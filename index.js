import { DeviceEventEmitter, NativeEventEmitter, NativeModules, Platform } from 'react-native';

/**
 * AssistboxOptions keys accepted via the `opts` parameter of the init* methods
 * (subset — see docs/options.md for the full list):
 * @typedef {Object} AssistboxOptions
 * @property {boolean} [enableLegacyButtonLayout] iOS and Android. Default: false.
 * @property {('snackbar'|'toast'|'none')} [messageType] iOS and Android. Default: 'snackbar'. Case-insensitive.
 * @property {('videoRoom'|'sip')} [webrtcPluginType] iOS and Android. Default: 'videoRoom'.
 * @property {string} [eventHandlerToken] iOS and Android.
 * @property {Object<string,string>} [eventHandlerHeaders] iOS and Android.
 * @property {RTPSenderParameters} [rtpSenderParameters] iOS and Android. Outgoing bitrate caps, in bps.
 * @property {number} [maxBitrate] Deprecated: use rtpSenderParameters.maxBitrate. Still accepted and forwarded to
 *   rtpSenderParameters.maxBitrate; rtpSenderParameters.maxBitrate wins when both are set.
 * @property {InitialMediaVisibility} [initialMediaVisibility] Initial visibility of the local video and audio for
 *   the other participants. Only the native C2C agent of an SFU call uses it.
 */

/**
 * @typedef {Object} InitialMediaVisibility
 * @property {boolean} [video] true shows, false hides the local video. When missing, the company configuration
 *   is followed.
 * @property {boolean} [audio] true shows, false hides the local audio. When missing, the company configuration
 *   is followed.
 */

/**
 * @typedef {Object} RTPSenderParameters
 * @property {number} [maxBitrate] Caps audio and video senders, in bps. When missing, the backend media stream
 *   settings bitrate is used.
 * @property {number} [maxBitrateAudioOnly] Caps only audio senders, in bps (e.g. 40000 or 128000); overrides
 *   maxBitrate for audio. Does not disable the backend bitrate for video.
 */

/**
 * Events (subscribed via registerEventListener, iOS and Android):
 * - "onScreenShareEvent": { event: string, message?: string } — values are normalized to
 *   SCREAMING_SNAKE in the bridge ('STARTED'...'CANCELLED'); CAPTURED_CONTENT_VISIBLE /
 *   CAPTURED_CONTENT_HIDDEN are emitted by Android only.
 * - "onSipCallEvent": { event: string } — values are normalized to SCREAMING_SNAKE in the
 *   bridge ('REGISTERED'...'NO_EXTENSION').
 * - "onSocketReconnectionAttempt": { attempt?: number }.
 * - "onSocketReconnectionSuccess": null.
 * - "onStartScreenShareButtonClick" / "onStopScreenShareButtonClick": null — when a listener
 *   is registered, the SDK default behavior (start/stopScreenShare) is suppressed.
 * - "onToggleMediaVisibility": { mediaType: 'video'|'audio', state: boolean } — the visibility applied by the
 *   signal server (state true = visible to the participants).
 * - "onToggleMediaVisibilityButtonClick": { mediaType: 'video'|'audio', state: boolean } — when a listener is
 *   registered, the SDK default behavior (toggleMediaVisibility) is suppressed.
 * Media visibility toggle failures are reported via onError with code MEDIA_VISIBILITY_TOGGLING_ERROR.
 * PiP enter failures are reported via onError with code PICTURE_IN_PICTURE_ENTER_ERROR.
 */

const ReactNativeAssistbox = NativeModules.ReactNativeAssistbox;
const eventEmitters = {};
const listeners = {};

// iOS 'updatingcall' cannot be derived via toUpperCase; this table maps iOS descriptions to
// canonical names, values not in the table (Android already emits canonical SCREAMING_SNAKE)
// pass through unchanged
const SIP_CALL_EVENT_BY_IOS_NAME = {
	registered: 'REGISTERED',
	calling: 'CALLING',
	accepted: 'ACCEPTED',
	progress: 'PROGRESS',
	unavailable: 'UNAVAILABLE',
	busy: 'BUSY',
	declined: 'DECLINED',
	hangup: 'HANGUP',
	error: 'ERROR',
	updatingcall: 'UPDATING_CALL',
	registration_failed: 'REGISTRATION_FAILED',
	no_extension: 'NO_EXTENSION',
};

// Converts platform-specific native strings to canonical SCREAMING_SNAKE; other events pass through unchanged
function normalizeEvent(eventName, payload) {
	if (eventName !== 'onScreenShareEvent' && eventName !== 'onSipCallEvent') return payload;
	if (!payload || typeof payload.event !== 'string') return payload;
	if (eventName === 'onScreenShareEvent') {
		return { ...payload, event: payload.event.toUpperCase() };
	}
	return { ...payload, event: SIP_CALL_EVENT_BY_IOS_NAME[payload.event] || payload.event };
}

function registerEventListener(eventName, listener) {
	listeners[eventName] = listener;
	setEventListenerStatus(eventName, !!listener);

	if (Platform.OS === 'ios') {
		if (!eventEmitters[eventName]) {
			eventEmitters[eventName] = new NativeEventEmitter(ReactNativeAssistbox);
		}
		eventEmitters[eventName].removeAllListeners(eventName);
		eventEmitters[eventName].addListener(eventName, (event) => {
			if (listeners[eventName]) listeners[eventName](normalizeEvent(eventName, event));
		});
	} else if (Platform.OS === 'android') {
		DeviceEventEmitter.removeAllListeners(eventName);
		DeviceEventEmitter.addListener(eventName, (event) => {
			if (listeners[eventName]) listeners[eventName](normalizeEvent(eventName, event));
		});
	}
}

function unregisterEventListener(eventName) {
	listeners[eventName] = null;
	setEventListenerStatus(eventName, false);

	if (Platform.OS === 'ios' && eventEmitters[eventName]) {
		eventEmitters[eventName].removeAllListeners(eventName);
	} else if (Platform.OS === 'android') {
		DeviceEventEmitter.removeAllListeners(eventName);
	}
}

function setEventListenerStatus(eventName, isRegistered) {
	if (ReactNativeAssistbox && ReactNativeAssistbox.setEventListenerStatus) {
		ReactNativeAssistbox.setEventListenerStatus(eventName, isRegistered);
	}
}

export default {
	registerEventListener,
	unregisterEventListener,
	/** @deprecated Use initNativeVideoCallWithToken instead. */
	initVideoCallWithToken(opts, successCallback, errorCallback) {
		if (!ReactNativeAssistbox) {
			console.warn('ReactNativeAssistbox native module is not available.');
			if (errorCallback) errorCallback('ReactNativeAssistbox native module is not available.');
			return;
		}
		ReactNativeAssistbox.initVideoCallWithToken(
			opts,
			successCallback,
			errorCallback
		);
	},

	/** @deprecated Use initNativeVideoCallWithAccessKey instead. */
	initVideoCallWithAccessKey(opts, successCallback, errorCallback) {
		if (!ReactNativeAssistbox) {
			console.warn('ReactNativeAssistbox native module is not available.');
			if (errorCallback) errorCallback('ReactNativeAssistbox native module is not available.');
			return;
		}
		ReactNativeAssistbox.initVideoCallWithAccessKey(
			opts,
			successCallback,
			errorCallback
		);
	},

	/** @deprecated Use initNativeC2CModuleAsAgent instead. */
	initC2CModuleAsAgent(opts, successCallback, errorCallback) {
		if (!ReactNativeAssistbox) {
			console.warn('ReactNativeAssistbox native module is not available.');
			if (errorCallback) errorCallback('ReactNativeAssistbox native module is not available.');
			return;
		}
		ReactNativeAssistbox.initC2CModuleAsAgent(
			opts,
			successCallback,
			errorCallback
		);
	},

	/** @deprecated Use initNativeC2CModuleAsClientWithApiKey instead. */
	initC2CModuleAsClientWithApiKey(opts, successCallback, errorCallback) {
		if (!ReactNativeAssistbox) {
			console.warn('ReactNativeAssistbox native module is not available.');
			if (errorCallback) errorCallback('ReactNativeAssistbox native module is not available.');
			return;
		}
		ReactNativeAssistbox.initC2CModuleAsClientWithApiKey(
			opts,
			successCallback,
			errorCallback
		);
	},

	/** @deprecated Use initNativeC2CModuleAsClientWithToken instead. */
	initC2CModuleAsClientWithToken(opts, successCallback, errorCallback) {
		if (!ReactNativeAssistbox) {
			console.warn('ReactNativeAssistbox native module is not available.');
			if (errorCallback) errorCallback('ReactNativeAssistbox native module is not available.');
			return;
		}
		ReactNativeAssistbox.initC2CModuleAsClientWithToken(
			opts,
			successCallback,
			errorCallback
		);
	},

	/** Native init (iOS and Android). On iOS the current screen must be inside a UINavigationController; otherwise errorCallback is invoked. */
	initNativeVideoCallWithToken(opts, successCallback, errorCallback) {
		if (!ReactNativeAssistbox || !ReactNativeAssistbox.initNativeVideoCallWithToken) {
			console.warn('ReactNativeAssistbox.initNativeVideoCallWithToken is not available.');
			if (errorCallback) errorCallback('ReactNativeAssistbox.initNativeVideoCallWithToken is not available.');
			return;
		}
		ReactNativeAssistbox.initNativeVideoCallWithToken(
			opts,
			successCallback,
			errorCallback
		);
	},

	/** Native init (iOS and Android). On iOS the current screen must be inside a UINavigationController; otherwise errorCallback is invoked. */
	initNativeVideoCallWithAccessKey(opts, successCallback, errorCallback) {
		if (!ReactNativeAssistbox || !ReactNativeAssistbox.initNativeVideoCallWithAccessKey) {
			console.warn('ReactNativeAssistbox.initNativeVideoCallWithAccessKey is not available.');
			if (errorCallback) errorCallback('ReactNativeAssistbox.initNativeVideoCallWithAccessKey is not available.');
			return;
		}
		ReactNativeAssistbox.initNativeVideoCallWithAccessKey(
			opts,
			successCallback,
			errorCallback
		);
	},

	/** Native init (iOS and Android). On iOS the current screen must be inside a UINavigationController; otherwise errorCallback is invoked. */
	initNativeC2CModuleAsAgent(opts, successCallback, errorCallback) {
		if (!ReactNativeAssistbox || !ReactNativeAssistbox.initNativeC2CModuleAsAgent) {
			console.warn('ReactNativeAssistbox.initNativeC2CModuleAsAgent is not available.');
			if (errorCallback) errorCallback('ReactNativeAssistbox.initNativeC2CModuleAsAgent is not available.');
			return;
		}
		ReactNativeAssistbox.initNativeC2CModuleAsAgent(
			opts,
			successCallback,
			errorCallback
		);
	},

	/** Native init (iOS and Android). On iOS the current screen must be inside a UINavigationController; otherwise errorCallback is invoked. */
	initNativeC2CModuleAsClientWithApiKey(opts, successCallback, errorCallback) {
		if (!ReactNativeAssistbox || !ReactNativeAssistbox.initNativeC2CModuleAsClientWithApiKey) {
			console.warn('ReactNativeAssistbox.initNativeC2CModuleAsClientWithApiKey is not available.');
			if (errorCallback) errorCallback('ReactNativeAssistbox.initNativeC2CModuleAsClientWithApiKey is not available.');
			return;
		}
		ReactNativeAssistbox.initNativeC2CModuleAsClientWithApiKey(
			opts,
			successCallback,
			errorCallback
		);
	},

	/** Native init (iOS and Android). On iOS the current screen must be inside a UINavigationController; otherwise errorCallback is invoked. */
	initNativeC2CModuleAsClientWithToken(opts, successCallback, errorCallback) {
		if (!ReactNativeAssistbox || !ReactNativeAssistbox.initNativeC2CModuleAsClientWithToken) {
			console.warn('ReactNativeAssistbox.initNativeC2CModuleAsClientWithToken is not available.');
			if (errorCallback) errorCallback('ReactNativeAssistbox.initNativeC2CModuleAsClientWithToken is not available.');
			return;
		}
		ReactNativeAssistbox.initNativeC2CModuleAsClientWithToken(
			opts,
			successCallback,
			errorCallback
		);
	},

	closeExternally() {
		if (!ReactNativeAssistbox) {
			console.warn('ReactNativeAssistbox native module is not available.');
			return;
		}
		ReactNativeAssistbox.closeExternally();
	},

	/** iOS only — closes the active native module (VideoCall or C2C). Use closeExternally() for the legacy flows and on Android. */
	closeNativeExternally() {
		if (!ReactNativeAssistbox || !ReactNativeAssistbox.closeNativeExternally) {
			console.warn('ReactNativeAssistbox.closeNativeExternally is not available.');
			return;
		}
		ReactNativeAssistbox.closeNativeExternally();
	},

	/**
	 * iOS only — PiP support for the native module. The PiP hide/show policy belongs to the app:
	 * in the onPictureInPictureModeChanged event call hideNativeSdk() when isInPictureInPictureMode
	 * is true, and showNativeSdk() when it is false.
	 */
	hideNativeSdk() {
		if (!ReactNativeAssistbox || !ReactNativeAssistbox.hideNativeSdk) {
			console.warn('ReactNativeAssistbox.hideNativeSdk is not available.');
			return;
		}
		ReactNativeAssistbox.hideNativeSdk();
	},

	/** iOS only — restores the native SDK screen hidden by hideNativeSdk. */
	showNativeSdk() {
		if (!ReactNativeAssistbox || !ReactNativeAssistbox.showNativeSdk) {
			console.warn('ReactNativeAssistbox.showNativeSdk is not available.');
			return;
		}
		ReactNativeAssistbox.showNativeSdk();
	},

	showCustomDialog(className) {
		if (!ReactNativeAssistbox) {
			console.warn('ReactNativeAssistbox native module is not available.');
			return;
		}
		if (Platform.OS === 'ios') {
			ReactNativeAssistbox.showCustomViewController(className);
		} else {
			ReactNativeAssistbox.showCustomDialogFragment(className);
		}
	},

	/**
	 * Actions (iOS and Android) include: startScreenShare, stopScreenShare, pauseScreenShare,
	 * resumeScreenShare, hideComponents/showComponents ({ components: string[] }) and
	 * stopMeeting ({ showEndMeetingDialog?: boolean }). See docs/api/dispatchAction.md.
	 */
	dispatchAction(action, params = {}) {
		if (!ReactNativeAssistbox) {
			console.warn('ReactNativeAssistbox native module is not available.');
			return;
		}
		ReactNativeAssistbox.dispatchAssistboxAction(action, params);
	},

	/**
	 * Shows (state: true) or hides (state: false) the local video or audio for the other participants without
	 * turning the camera or the microphone off. Only the native C2C agent of an SFU call supports it. Same as
	 * dispatchAction('toggleMediaVisibility', { mediaType, state }); invalid input is logged and ignored.
	 * @param {{ mediaType: ('video'|'audio'), state: boolean }} params
	 */
	toggleMediaVisibility({ mediaType, state } = {}) {
		if (!ReactNativeAssistbox) {
			console.warn('ReactNativeAssistbox native module is not available.');
			return;
		}
		ReactNativeAssistbox.dispatchAssistboxAction('toggleMediaVisibility', { mediaType, state });
	},

	hideCustomDialog() {
		if (!ReactNativeAssistbox) {
			console.warn('ReactNativeAssistbox native module is not available.');
			return;
		}
		if (Platform.OS === 'ios') {
			ReactNativeAssistbox.hideCustomViewController();
		} else {
			ReactNativeAssistbox.hideCustomDialogFragment();
		}
	},

	isSdkOpen() {
		if (!ReactNativeAssistbox) {
			console.warn('ReactNativeAssistbox native module is not available.');
			return false;
		}
		return ReactNativeAssistbox.isSdkOpen();
	},

	resumeSdk() {
		if (!ReactNativeAssistbox) {
			console.warn('ReactNativeAssistbox native module is not available.');
			return;
		}
		ReactNativeAssistbox.resumeSdk();
	},
};