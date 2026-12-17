import type messages from "./messages/en.json";

declare module "next-intl" {
  interface AppConfig {
    Locale: "en-KE";
    Messages: typeof messages;
  }
}

// Smile ID's camera web component (app/(member)/verify/smile-camera.tsx)
declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "smart-camera-web": React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement>,
        HTMLElement
      > & {
        "theme-color"?: string;
      };
    }
  }
}
