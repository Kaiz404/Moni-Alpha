import { setListenerManifestEntries } from '../plugins/with-notification-listener-manifest';

const LOCATION_TASK_SERVICE = 'expo.modules.location.services.LocationTaskService';

describe('notification listener manifest plugin', () => {
  it('removes the location service from a manifest that declares no service yet', () => {
    const manifest = setListenerManifestEntries({
      manifest: { $: { package: 'com.monicat.android' }, application: [{ $: { 'android:name': '.MainApplication' } }] },
    });

    expect(manifest.manifest.application[0].service).toEqual([
      { $: { 'android:name': LOCATION_TASK_SERVICE, 'tools:node': 'remove' } },
    ]);
    expect(manifest.manifest.application[0].$['tools:replace']).toBe('android:allowBackup');
    expect(manifest.manifest.queries).toEqual([
      {
        intent: [
          {
            action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
            category: [{ $: { 'android:name': 'android.intent.category.LAUNCHER' } }],
          },
        ],
      },
    ]);
  });

  it('keeps the services already declared and adds the removal once across prebuilds', () => {
    const listener = { $: { 'android:name': 'com.lesimoes.androidnotificationlistener.RNAndroidNotificationListener' } };
    const input = {
      manifest: { $: {}, application: [{ $: {}, service: [listener] }] },
    };

    const manifest = setListenerManifestEntries(setListenerManifestEntries(input));

    expect(manifest.manifest.application[0].service).toEqual([
      listener,
      { $: { 'android:name': LOCATION_TASK_SERVICE, 'tools:node': 'remove' } },
    ]);
    expect(manifest.manifest.queries).toHaveLength(1);
  });
});
