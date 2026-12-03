import { Injectable, signal } from '@angular/core';
import { AlertSeverity } from '../models';

@Injectable({ providedIn: 'root' })
export class AlertSoundService {
  private audioCtx: AudioContext | null = null;

  readonly audioUnlocked = signal<boolean>(false);
  readonly soundBlocked = signal<boolean>(false);
  readonly notificationPermission = signal<NotificationPermission | 'unsupported'>(
    this.readNotificationPermission()
  );

  async unlockAudio(): Promise<boolean> {
    try {
      const ctx = this.ensureContext();
      if (!ctx) {
        this.soundBlocked.set(true);
        return false;
      }
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      const unlocked = ctx.state === 'running';
      this.audioUnlocked.set(unlocked);
      this.soundBlocked.set(!unlocked);
      return unlocked;
    } catch {
      this.soundBlocked.set(true);
      return false;
    }
  }

  async playAlertBeep(severity: AlertSeverity, volume = 0.7): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') {
      this.soundBlocked.set(true);
      return false;
    }

    this.soundBlocked.set(false);
    const safeVol = Math.max(0.05, Math.min(1, volume));
    const now = ctx.currentTime;

    if (severity === 'CRITICAL') {
      // Triple bip d'urgence (880 Hz -> 660 Hz -> 880 Hz)
      this.scheduleTone(ctx, 880, now, 0.16, safeVol);
      this.scheduleTone(ctx, 660, now + 0.2, 0.16, safeVol);
      this.scheduleTone(ctx, 880, now + 0.4, 0.24, safeVol);
    } else if (severity === 'WARNING') {
      this.scheduleTone(ctx, 587.33, now, 0.18, safeVol * 0.8);
    } else {
      this.scheduleTone(ctx, 440, now, 0.12, safeVol * 0.5);
    }

    return true;
  }

  async testSound(volume = 0.7): Promise<boolean> {
    const ok = await this.unlockAudio();
    if (!ok) return false;
    return this.playAlertBeep('CRITICAL', volume);
  }

  async requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
    if (typeof Notification === 'undefined') {
      this.notificationPermission.set('unsupported');
      return 'unsupported';
    }
    const result = await Notification.requestPermission();
    this.notificationPermission.set(result);
    return result;
  }

  sendBrowserNotification(title: string, body: string): void {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
      return;
    }
    try {
      new Notification(title, { body });
    } catch {
      // Ignore environments blocking Notification constructor
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.audioCtx = new AudioCtx();
    }
    return this.audioCtx;
  }

  private scheduleTone(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    volume: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private readNotificationPermission(): NotificationPermission | 'unsupported' {
    if (typeof Notification === 'undefined') return 'unsupported';
    return Notification.permission;
  }
}
