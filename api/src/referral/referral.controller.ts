import { BadRequestException, Body, Controller, Delete, Get, Headers, HttpCode, Param, Post, Put, Query, Req } from '@nestjs/common';
import { Request } from 'express';
import { PanelAuthService } from '../auth/panel-auth.service';
import { AttachDto, CodeDto, InternalClaimDto, SettingsDto, VoidDto } from './referral.dto';
import { ReferralService } from './referral.service';

@Controller('api')
export class ReferralController {
  constructor(private readonly svc: ReferralService, private readonly auth: PanelAuthService) {}

  // ─── Public (aucune donnée sensible) ─────────────────────────────────────────

  /** GET /api/public/info — page d'atterrissage d'un lien de parrainage : où envoyer le visiteur. */
  @Get('public/info')
  info() {
    const s = this.svc.settings;
    return { enabled: s.enabled, panel_url: s.panel_url };
  }

  // ─── Utilisateur ─────────────────────────────────────────────────────────────

  @Get('me')
  async me(@Req() req: Request) {
    const user = await this.auth.authenticate(req);
    return { ...(await this.svc.me(user)), admin: user.role === 'ADMIN' };
  }

  @Post('code')
  @HttpCode(200)
  async setCode(@Req() req: Request, @Body() dto: CodeDto) {
    const user = await this.auth.authenticate(req);
    this.svc.setCode(user, dto.code);
    return this.svc.me(user);
  }

  @Post('claim')
  @HttpCode(200)
  async claim(@Req() req: Request, @Body() dto: CodeDto) {
    const user = await this.auth.authenticate(req);
    this.svc.claim(user, dto.code);
    return this.svc.me(user);
  }

  // ─── Administration ──────────────────────────────────────────────────────────

  @Get('admin/overview')
  async overview(@Req() req: Request) {
    await this.auth.requireAdmin(req);
    return this.svc.overview();
  }

  @Get('admin/referrals')
  async referrals(@Req() req: Request, @Query('q') q?: string, @Query('limit') limit?: string, @Query('offset') offset?: string) {
    await this.auth.requireAdmin(req);
    return this.svc.listReferrals({ q: (typeof q === 'string' ? q.slice(0, 80) : undefined), limit: limit ? Number(limit) : undefined, offset: offset ? Number(offset) : undefined });
  }

  @Post('admin/referrals')
  @HttpCode(200)
  async attach(@Req() req: Request, @Body() dto: AttachDto) {
    const admin = await this.auth.requireAdmin(req);
    const users = await this.auth.listPanelUsers(admin.token);
    const target = users.find((u) => u.email.toLowerCase() === dto.email.trim().toLowerCase());
    if (!target) throw new BadRequestException('USER_NOT_FOUND');
    return { referral: this.svc.attach(dto.code, target) };
  }

  @Delete('admin/referrals/:id')
  async detach(@Req() req: Request, @Param('id') id: string) {
    await this.auth.requireAdmin(req);
    this.svc.detach(id);
    return { success: true };
  }

  @Get('admin/entries')
  async entries(
    @Req() req: Request, @Query('status') status?: string, @Query('type') type?: string, @Query('q') q?: string,
    @Query('limit') limit?: string, @Query('offset') offset?: string,
  ) {
    await this.auth.requireAdmin(req);
    return this.svc.listEntries({ status, type, q: (typeof q === 'string' ? q.slice(0, 80) : undefined), limit: limit ? Number(limit) : undefined, offset: offset ? Number(offset) : undefined });
  }

  @Post('admin/entries/:id/:action')
  @HttpCode(200)
  async act(@Req() req: Request, @Param('id') id: string, @Param('action') action: string, @Body() dto: VoidDto) {
    await this.auth.requireAdmin(req);
    return { entry: await this.svc.act(id, action, dto?.reason) };
  }

  @Get('admin/settings')
  async settings(@Req() req: Request) {
    await this.auth.requireAdmin(req);
    return { settings: this.svc.settings };
  }

  @Put('admin/settings')
  async updateSettings(@Req() req: Request, @Body() dto: SettingsDto) {
    await this.auth.requireAdmin(req);
    return { settings: this.svc.updateSettings(dto) };
  }

  @Post('admin/sync')
  @HttpCode(200)
  async sync(@Req() req: Request) {
    await this.auth.requireAdmin(req);
    return this.svc.sync();
  }

  // ─── Appels internes (clé API du panel) ──────────────────────────────────────

  /** POST /api/internal/claim — rattache un client à un parrain depuis un autre addon / le panel (ex. à l'inscription). */
  @Post('internal/claim')
  @HttpCode(200)
  internalClaim(@Headers('x-panel-key') key: string | undefined, @Body() dto: InternalClaimDto) {
    this.auth.requirePanelKey(key);
    const ref = this.svc.claim({ id: dto.user_id, email: dto.user_email ?? '' }, dto.code);
    return { success: true, referral_id: ref.id };
  }
}
