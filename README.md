# react-native-assistbox

React Native bridge for the [Assistbox](https://assistbox.io) video calling and Click-to-Call (C2C) SDKs on iOS and Android. It lets a React Native app start video calls, listen to SDK events, and trigger in-call actions.

## Requirements

- **iOS:** 13.0+, CocoaPods. The `AssistboxLib` and `WebRTC` xcframeworks (provided by Assistbox) must be added by the consuming app.
- **Android:** minSdk 24, compileSdk 34. The Assistbox SDK 24.x AARs (`assistbox-*.aar`, `libwebrtc-*.aar`) must be provided by the consuming app.

## Installation

Add the package from a git tag:

```json
"dependencies": {
	"react-native-assistbox": "github:assistbox/react-native-assistbox#v24.0.0"
}
```

### iOS

1. The podspec lives under `ios/` (not the package root), so add an explicit pod entry to your app's Podfile:

   ```ruby
   pod 'react-native-assistbox', :path => '../node_modules/react-native-assistbox/ios'
   ```

2. Add the `AssistboxLib` and `WebRTC` xcframeworks to your app and make them visible to the pod target (e.g. via `FRAMEWORK_SEARCH_PATHS` in your Podfile). The bridge imports `AssistboxLib` directly.

3. Install pods:

   ```sh
   cd ios && pod install
   ```

### Android

The bridge compiles against the Assistbox SDK with `compileOnly`; your app provides the AARs at build time in one of two ways:

- Copy `assistbox-*.aar` and `libwebrtc-*.aar` into the `libs/` folder at your project root, **or**
- Define `libs.assistbox.lib` and `libs.assistbox.webrtc` in your Gradle version catalog.

The native module and its event handler are registered automatically (React Native autolinking + manifest meta-data); no additional setup is required.

## Usage

```js
import Assistbox from 'react-native-assistbox';

// Listen to SDK events
Assistbox.registerEventListener('onMeetingStart', (e) => {
	console.log('Meeting started', e.appointmentId, e.participantId);
});

// Start a video call
Assistbox.initVideoCallWithAccessKey(
	{
		accessKey: '<ACCESS_KEY>',
		mobileServiceEndpoint: 'https://<mobile-service-endpoint>',
	},
	(msg) => console.log(msg),
	(err) => console.error(err),
);

// Trigger an in-call action
Assistbox.dispatchAction('closeMicrophone');
```

### Remote media visibility

The native C2C agent of an SFU call can show or hide its local video or audio for the other participants without turning the camera or the microphone off. Other calls do not support it and report `MEDIA_VISIBILITY_TOGGLING_ERROR`. When the meeting screen is not open, the request is ignored and no callback is triggered.

```js
// Hide the local video from the other participants
Assistbox.toggleMediaVisibility({ mediaType: 'video', state: false });

// Applied state (also emitted for the initial visibility when the call starts)
Assistbox.registerEventListener('onToggleMediaVisibility', ({ mediaType, state }) => {
	console.log(mediaType, state ? 'visible' : 'hidden');
});

// Registering this listener replaces the default behavior of the toggle buttons;
// call toggleMediaVisibility yourself to apply the change
Assistbox.registerEventListener('onToggleMediaVisibilityButtonClick', ({ mediaType, state }) => {
	Assistbox.toggleMediaVisibility({ mediaType, state });
});
```

- `mediaType` is `'video'` or `'audio'`; `state: true` shows the media, `false` hides it. Invalid input is logged and ignored.
- Failures are reported through `onError` with the code `MEDIA_VISIBILITY_TOGGLING_ERROR` (the payload contains the `mediaType`).
- The `initialMediaVisibility` init option (`{ video?: boolean, audio?: boolean }`) sets the visibility applied when the call starts. A missing value follows the company configuration.
- The toggle buttons can be hidden with the `BTN_TOGGLE_VIDEO_VISIBILITY_FOR_REMOTE` and `BTN_TOGGLE_AUDIO_VISIBILITY_FOR_REMOTE` components (`hiddenComponentList`, `hideComponents`). `showComponents` does not reveal components hidden by the server configuration.

> **Note (iOS):** the native init methods (`initNativeVideoCallWithToken`, `initNativeVideoCallWithAccessKey`, `initNativeC2CModule*`) require the app's root view controller to be — or be embedded in — a `UINavigationController`; otherwise the error callback is invoked. The legacy `init*` methods do not have this requirement.

## API reference

Full documentation, including init options, events and in-call actions, lives at [docs.assistbox.io](https://docs.assistbox.io).

## License

MIT
