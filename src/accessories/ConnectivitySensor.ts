import { Service, PlatformAccessory } from 'homebridge';
import { BestwayPlatform } from '../platform';
import { BestwayApiClient } from '../client';

export class ConnectivitySensor {
  private service: Service;
  private client: BestwayApiClient;

  constructor(private platform: BestwayPlatform, private accessory: PlatformAccessory, client: BestwayApiClient) {
    this.client = client;
    const hap = this.platform.api.hap;
    const ServiceType = hap.Service;
    // Use ContactSensor to show connectivity/errors in HomeKit
    this.service = accessory.getService(ServiceType.ContactSensor) || accessory.addService(ServiceType.ContactSensor, 'Spa Connectivity');
    this.service.getCharacteristic(hap.Characteristic.ContactSensorState).onGet(this.handleGetState.bind(this));
  }

  private async getState() {
    const did = this.accessory.context.device.did;
    return this.client.fetchLatest(did);
  }

  async handleGetState() {
    const s = await this.getState();
    // ContactSensorState: 0 = CONTACT_DETECTED, 1 = CONTACT_NOT_DETECTED
    if (!s) return 1;
    return s.updated_at ? 0 : 1;
  }
}