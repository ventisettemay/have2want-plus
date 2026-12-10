// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// Global type augmentations for Have2Want Plus
// These types are declared in a .d.ts file to avoid JSX/TS parsing issues in .jsx files

interface PiAdsInterface {
  showRewardedVideo: (options: {
    onReward: () => void;
    onError: (error: Error) => void;
    onClose: () => void;
  }) => Promise<void>;

  showInterstitial: (options: {
    onClose: () => void;
    onError: (error: Error) => void;
  }) => Promise<void>;

  isRewardedVideoAvailable: () => Promise<boolean>;
  isInterstitialAvailable: () => Promise<boolean>;
}

interface PiNetworkSDK {
  init: (options: { version: string; sandbox?: boolean }) => void;
  authenticate: (
    scopes: string[],
    onIncompletePaymentFound?: (payment: any) => void
  ) => Promise<{
    accessToken: string;
    user: { uid: string; username: string };
  }>;
  createPayment: (paymentData: any, callbacks?: any) => Promise<any>;
  Ads?: PiAdsInterface;
}

declare global {
  interface Window {
    Pi?: PiNetworkSDK;
    // Browser APIs for ESLint no-undef
    requestAnimationFrame: (callback: FrameRequestCallback) => number;
    cancelAnimationFrame: (handle: number) => void;
    ResizeObserver: new (callback: ResizeObserverCallback) => ResizeObserver;
    ResizeObserverEntry: any;
    ResizeObserverCallback: (entries: ResizeObserverEntry[], observer: ResizeObserver) => void;
    IntersectionObserver: new (callback: IntersectionObserverCallback, options?: IntersectionObserverInit) => IntersectionObserver;
    IntersectionObserverEntry: any;
    IntersectionObserverCallback: (entries: IntersectionObserverEntry[], observer: IntersectionObserver) => void;
    MutationObserver: new (callback: MutationCallback) => MutationObserver;
    MutationCallback: (mutations: MutationRecord[], observer: MutationObserver) => void;
    MediaRecorder: new (stream: MediaStream, options?: MediaRecorderOptions) => MediaRecorder;
    MediaStream: any;
    RTCPeerConnection: any;
    RTCSessionDescription: any;
    RTCIceCandidate: any;
    RTCIceServer: any;
    RTCSessionDescriptionInit: any;
    RTCIceCandidateInit: any;
    BroadcastChannel: new (name: string) => BroadcastChannel;
    MessageEvent: any;
    TextEncoder: new () => TextEncoder;
    TextDecoder: new (label: string, options?: TextDecoderOptions) => TextDecoder;
    atob: (data: string) => string;
    btoa: (data: string) => string;
    CryptoKey: any;
    CryptoKeyPair: any;
    BufferSource: any;
    CanvasRenderingContext2D: any;
    WebGLRenderingContext: any;
    HTMLCanvasElement: any;
    HTMLVideoElement: any;
    HTMLDivElement: any;
    HTMLInputElement: any;
    HTMLImageElement: any;
    EventListener: any;
    Audio: new (src?: string) => HTMLAudioElement;
    Image: new (width?: number, height?: number) => HTMLImageElement;
    global: any;
    process: any;
    crypto: any;
    caches: any;
    Cache: any;
  }
}

export {};