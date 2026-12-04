export default [
  {
    files: ['src/**/*.{jsx,js}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: {
        ecmaFeatures: { jsx: true }
      },
      globals: {
        document: 'readonly', window: 'readonly', console: 'readonly',
        navigator: 'readonly', localStorage: 'readonly', sessionStorage: 'readonly',
        location: 'readonly', history: 'readonly', screen: 'readonly',
        setTimeout: 'readonly', clearTimeout: 'readonly',
        setInterval: 'readonly', clearInterval: 'readonly',
        fetch: 'readonly', Request: 'readonly', Response: 'readonly',
        FormData: 'readonly', FileReader: 'readonly', Blob: 'readonly',
        ArrayBuffer: 'readonly', Promise: 'readonly', Map: 'readonly',
        Set: 'readonly', WeakMap: 'readonly', WeakSet: 'readonly',
        Symbol: 'readonly', BigInt: 'readonly', JSON: 'readonly',
        Math: 'readonly', Date: 'readonly', RegExp: 'readonly',
        Array: 'readonly', Object: 'readonly', String: 'readonly',
        Number: 'readonly', Boolean: 'readonly', Function: 'readonly',
        Error: 'readonly', TypeError: 'readonly', ReferenceError: 'readonly',
        URLSearchParams: 'readonly', URL: 'readonly', HTMLElement: 'readonly',
        Event: 'readonly', MouseEvent: 'readonly', KeyboardEvent: 'readonly',
        TouchEvent: 'readonly', FocusEvent: 'readonly', WheelEvent: 'readonly',
        CustomEvent: 'readonly', File: 'readonly', FileList: 'readonly',
        NodeList: 'readonly', HTMLCollection: 'readonly',
        IntersectionObserver: 'readonly', ResizeObserver: 'readonly',
        MutationObserver: 'readonly', Performance: 'readonly',
        cancelAnimationFrame: 'readonly', requestAnimationFrame: 'readonly',
        performance: 'readonly', Audio: 'readonly', MediaRecorder: 'readonly',
        SpeechSynthesisUtterance: 'readonly',
        React: 'readonly', JSX: 'readonly',
        module: 'readonly', require: 'readonly', exports: 'readonly',
        __dirname: 'readonly', __filename: 'readonly',
        process: 'readonly', Buffer: 'readonly', globalThis: 'readonly',
        describe: 'readonly', it: 'readonly', test: 'readonly',
        expect: 'readonly', vi: 'readonly',
        beforeEach: 'readonly', afterEach: 'readonly',
        beforeAll: 'readonly', afterAll: 'readonly',
      }
    }
  }
];
