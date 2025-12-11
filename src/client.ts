import got from 'got';
import { Logger } from 'homebridge';

export interface DeviceInfo {
  did: string;
  product_name: string;
  alias?: string;
  is_online: boolean;
  supportsTemperature?: boolean;
}

export interface DeviceStatus {
  updated_at: number;
  attrs: Record<string, any>;
}

const APP_ID = '98754e684ec045528b073876c34c7348';

export class BestwayApiClient {
  private username?: string;
  private password?: string;
  private apiRoot?: string;
  private token?: string;
  private tokenExpiry?: number;
  private log: Logger;
  public devices: Map<string, DeviceInfo> = new Map();
  private cache: Map<string, DeviceStatus> = new Map();

  constructor(config: any, log: Logger) {
    this.username = config?.username;
    this.password = config?.password;
    this.apiRoot = config?.apiRoot || 'https://iot2.bestway.com';
    this.log = log;
  }

  async init() {
    if (!this.username || !this.password) {
      throw new Error('username/password required in platform config');
    }
    await this.loginIfNeeded();
    await this.refreshBindings();
  }

  private async loginIfNeeded() {
    const now = Math.floor(Date.now() / 1000);
    if (this.token && this.tokenExpiry && this.tokenExpiry - 3600 * 24 * 30 > now) {
      this.log.info('Reusing existing token');
      return;
    }
    this.log.info('Requesting new Bestway auth token');
    const body = { username: this.username, password: this.password, lang: 'en' };
    const resp = await got.post(`${this.apiRoot}/app/login`, {
      json: body,
      timeout: { request: 10_000 },
      headers: { 'Content-type': 'application/json; charset=UTF-8', 'X-Gizwits-Application-Id': APP_ID },
      responseType: 'json',
    });
    const data: any = resp.body;
    this.token = data.token;
    this.tokenExpiry = data.expire_at;
    this.log.debug('Obtained token expiring at %s', this.tokenExpiry);
  }

  private headers() {
    return {
      'Content-type': 'application/json; charset=UTF-8',
      'X-Gizwits-Application-Id': APP_ID,
      'X-Gizwits-User-token': this.token || '',
    };
  }

  async refreshBindings(): Promise<DeviceInfo[]> {
    await this.loginIfNeeded();
    const resp = await got.get(`${this.apiRoot}/app/bindings`, {
      headers: this.headers(),
      timeout: { request: 10_000 },
      responseType: 'json',
    });
    const data: any = resp.body;
    const devices = (data.devices || []).map((d: any) => {
      const info: DeviceInfo = {
        did: d.did || d.device_id,
        product_name: d.product_name,
        alias: d.dev_alias,
        is_online: !!d.is_online,
        supportsTemperature: !!(d.product_name && (d.product_name.toLowerCase().includes('spa') || d.product_name.toLowerCase().includes('hot'))),
      };
      this.devices.set(info.did, info);
      return info;
    });
    return devices;
  }

  async fetchLatest(deviceId: string): Promise<DeviceStatus | undefined> {
    await this.loginIfNeeded();
    const resp = await got.get(`${this.apiRoot}/app/devdata/${deviceId}/latest`, {
      headers: this.headers(),
      timeout: { request: 10_000 },
      responseType: 'json',
    });
    const data: any = resp.body;
    if (!data || data.updated_at === 0) {
      this.log.debug('No data for %s (maybe offline)', deviceId);
      return undefined;
    }
    const status: DeviceStatus = { updated_at: data.updated_at, attrs: data.attr || data.attrs || {} };
    const cached = this.cache.get(deviceId);
    if (!cached || status.updated_at >= cached.updated_at) {
      this.cache.set(deviceId, status);
    }
    return this.cache.get(deviceId);
  }

  async fetchLatestForAll(): Promise<Record<string, DeviceStatus>> {
    const results: Record<string, DeviceStatus> = {};
    for (const did of this.devices.keys()) {
      const s = await this.fetchLatest(did);
      if (s) results[did] = s;
    }
    return results;
  }

  async controlDevice(deviceId: string, attrs: Record<string, any>) {
    await this.loginIfNeeded();
    const resp = await got.post(`${this.apiRoot}/app/control/${deviceId}`, {
      json: { attrs },
      headers: this.headers(),
      timeout: { request: 10_000 },
      responseType: 'json',
    });
    // Update cache with optimistic values (mimic HA behavior)
    const now = Math.floor(Date.now() / 1000);
    const cached = this.cache.get(deviceId) || { updated_at: now, attrs: {} };
    cached.updated_at = now;
    for (const [k, v] of Object.entries(attrs)) {
      cached.attrs[k] = v;
    }
    this.cache.set(deviceId, cached);
    return resp.body;
  }
}