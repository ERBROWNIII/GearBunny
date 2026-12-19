import { Capacitor, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Geolocation } from '@capacitor/geolocation';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Share } from '@capacitor/share';
import { installNative } from './native.mjs';

if (Capacitor.isNativePlatform()) {
  installNative(window, {
    App, Filesystem, cacheDirectory: Directory.Cache, Geolocation, LocalNotifications,
    Share, GearBunny: registerPlugin('GearBunny')
  }).catch(() => {
    console.error('Gear Bunny native integration failed');
    window.alert('Android features could not start. Close and reopen Gear Bunny.');
  });
}
