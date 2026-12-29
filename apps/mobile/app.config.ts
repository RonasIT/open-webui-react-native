import { ExpoConfig } from '@expo/config';
import { EASConfig } from 'expo-manifests';
import { AppEnv } from '../../libs/shared/utils/app-env/src/env';
import { AppEnvName } from '../../libs/shared/utils/app-env/src/app-env';
import { compact } from 'lodash-es';

const createConfig = (): Omit<ExpoConfig, 'extra'> & { extra: { eas: EASConfig } & typeof extra } => {
  const projectId = process.env.EXPO_PUBLIC_PROJECT_ID;
  const appEnv = new AppEnv((process.env.EXPO_PUBLIC_APP_ENV as AppEnvName) || 'development');

  const appId = process.env.EXPO_PUBLIC_APP_ID;
  const iosAppStoreId = process.env.EXPO_PUBLIC_IOS_APP_STORE_ID;
  const playStoreAppId = process.env.EXPO_PUBLIC_PLAY_STORE_APP_ID || appId;

  const extra = {
    eas: { projectId } as EASConfig,
    sentry: {
      dsn: process.env.SENTRY_DSN,
    },
    supabase: {
      url: process.env.SUPABASE_URL,
      publishableKey: process.env.SUPABASE_PUBLISHABLE_KEY,
    },
    env: appEnv.current,
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return {
    name: process.env.EXPO_PUBLIC_APP_NAME as string,
    slug: process.env.EXPO_PUBLIC_APP_SLUG as string,
    scheme: process.env.EXPO_PUBLIC_APP_SCHEME as string,
    owner: process.env.EXPO_PUBLIC_APP_OWNER as string,
    version: '1.21.2',
    userInterfaceStyle: 'automatic',
    orientation: 'portrait',
    icon: './assets/icon.png',
    runtimeVersion: {
      policy: 'appVersion',
    },
    experiments: {
      reactCompiler: true,
    },
    updates: {
      url: `https://u.expo.dev/${projectId}`,
    },
    locales: {
      id: {
        ios: {
          NSCameraUsageDescription:
            'Open MobileUI menggunakan kamera agar Anda dapat mengambil foto dan langsung membagikannya dalam obrolan.',
          NSMicrophoneUsageDescription:
            'Open MobileUI menggunakan mikrofon agar Anda dapat merekam dan mengirim pesan suara dalam obrolan.',
          NSPhotoLibraryAddUsageDescription:
            'Open MobileUI menyimpan gambar yang Anda unduh dari obrolan ke perpustakaan foto.',
          NSPhotoLibraryUsageDescription:
            'Open MobileUI mengakses perpustakaan foto agar Anda dapat memilih foto untuk dibagikan dalam obrolan atau dijadikan foto profil.',
        },
      },
      ko: {
        ios: {
          NSCameraUsageDescription: 'Open MobileUI에서 사진을 찍어 채팅에 바로 공유할 수 있도록 카메라를 사용합니다.',
          NSMicrophoneUsageDescription:
            'Open MobileUI에서 음성 메시지를 녹음해 채팅에 보낼 수 있도록 마이크를 사용합니다.',
          NSPhotoLibraryAddUsageDescription:
            'Open MobileUI에서 채팅으로 공유된 이미지를 다운로드할 때 사진 보관함에 저장합니다.',
          NSPhotoLibraryUsageDescription:
            'Open MobileUI에서 사진을 골라 채팅에 공유하거나 프로필 사진으로 설정할 수 있도록 사진 보관함에 접근합니다.',
        },
      },
    },
    ios: {
      bundleIdentifier: appId,
      appStoreUrl: `https://apps.apple.com/app/id${iosAppStoreId}`,
      supportsTablet: false,
      buildNumber: appEnv.select({
        default: '18',
        production: '63',
      }),
      config: {
        usesNonExemptEncryption: false,
      },
      infoPlist: {
        // Allow connecting to self-hosted Open WebUI servers that are reachable
        // only over plain HTTP (local network, Docker, Raspberry Pi, Tailscale).
        NSAppTransportSecurity: {
          NSAllowsArbitraryLoads: true,
        },
      },
    },
    android: {
      package: appId,
      playStoreUrl: `https://play.google.com/store/apps/details?id=${playStoreAppId}`,
      versionCode: appEnv.select({
        default: 15,
        production: 63,
      }),
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#FFFFFF',
      },
    },
    web: {
      bundler: 'metro',
    },
    plugins: compact([
      'expo-router',
      './plugins/with-font-scale-config-change',
      './plugins/with-share-intent-once',
      [
        'expo-dev-client',
        {
          launchMode: 'launcher',
        },
      ],
      [
        'expo-localization',
        {
          supportedLocales: {
            ios: [
              'en',
              'de',
              'es',
              'fr',
              'pt-BR',
              'ru',
              'zh-Hans',
              'ja',
              'ro',
              'it',
              'ar',
              'hi',
              'tr',
              'pl',
              'uk',
              'nl',
              'ko',
              'id',
            ],
          },
        },
      ],
      [
        'expo-sharing',
        {
          ios: {
            enabled: true,
            activationRule: {
              supportsImageWithMaxCount: 10,
            },
          },
          android: {
            enabled: true,
            singleShareMimeTypes: ['image/*'],
            multipleShareMimeTypes: ['image/*'],
          },
        },
      ],
      'expo-asset',
      [
        'expo-splash-screen',
        {
          image: './assets/splash.png',
          backgroundColor: '#ffffff',
          imageWidth: 140,
          dark: {
            image: './assets/splash-dark.png',
            backgroundColor: '#000000',
          },
        },
      ],
      [
        'expo-image-picker',
        {
          photosPermission:
            'Open MobileUI uses your photo library to let you select and share images in chat conversations and set your profile picture.',
          cameraPermission:
            'Open MobileUI uses your camera to let you take photos and share them directly in chat conversations.',
        },
      ],
      [
        'expo-media-library',
        {
          savePhotosPermission:
            'Open MobileUI saves photos to your library when you download images shared in chat conversations.',
          granularPermissions: [],
        },
      ],
      [
        'expo-audio',
        {
          microphonePermission:
            'Open MobileUI uses your microphone to let you record and send voice messages in chat conversations.',
          enableBackgroundPlayback: false,
          enableBackgroundRecording: false,
        },
      ],
      [
        '@sentry/react-native/expo',
        {
          url: 'https://sentry.io/',
          organization: 'open-mobileui',
          project: 'react-native',
        },
      ],
      'expo-iap',
      [
        'expo-build-properties',
        {
          android: {
            // Allow plain HTTP connections to self-hosted servers (local network,
            // Tailscale, etc.). Mirrors iOS NSAllowsArbitraryLoads above.
            usesCleartextTraffic: true,
          },
        },
      ],
    ]),
    extra,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any;
};

export default createConfig;
