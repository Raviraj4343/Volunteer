// Makes Clerk's prebuilt components (sign-in, sign-up, the user menu) match the
// Volunteer design system in both themes. Clerk needs real colour values (it builds
// its own shades from them), so the palette mirrors the tokens in src/index.css.
const PALETTES = {
  light: {
    colorPrimary: "#0d7a63",
    colorPrimaryForeground: "#ffffff",
    colorForeground: "#16181a",
    colorMutedForeground: "#6b7069",
    colorMuted: "#f4f5f3",
    colorBackground: "#ffffff",
    colorInput: "#ffffff",
    colorInputForeground: "#16181a",
    colorNeutral: "#16181a",
    colorBorder: "#dfe2dd",
    colorDanger: "#dc3d43",
    colorSuccess: "#1f9d55",
    colorWarning: "#d98b06",
  },
  dark: {
    colorPrimary: "#34b892",
    colorPrimaryForeground: "#04140f",
    colorForeground: "#eceeec",
    colorMutedForeground: "#9aa39e",
    colorMuted: "#1b201e",
    colorBackground: "#151917",
    colorInput: "#1b201e",
    colorInputForeground: "#eceeec",
    colorNeutral: "#eceeec",
    colorBorder: "#323936",
    colorDanger: "#ef5a5f",
    colorSuccess: "#3cc477",
    colorWarning: "#e9a23b",
    colorShadow: "#000000",
  },
};

/** resolvedTheme: "light" | "dark" (from useTheme()). */
export function getClerkAppearance(resolvedTheme = "light") {
  return {
    variables: {
      ...PALETTES[resolvedTheme === "dark" ? "dark" : "light"],
      fontFamily: '"Plus Jakarta Sans Variable", ui-sans-serif, system-ui, sans-serif',
      borderRadius: "0.75rem",
    },
    elements: {
      card: "shadow-none border-0",
      rootBox: "w-full",
      cardBox: "w-full shadow-none sm:shadow-float sm:border sm:border-border rounded-3xl",
      formButtonPrimary: "rounded-full h-11 text-[15px] font-semibold normal-case shadow-none",
      socialButtonsBlockButton: "rounded-full h-11 border-input",
      formFieldInput: "rounded-xl h-11",
      footerActionLink: "font-semibold",
      userButtonAvatarBox: "size-9",
    },
  };
}

// Options for Clerk's "Manage account" window (opened from <UserButton> and the profile
// page's settings button). Clerk adds an "API keys" page there when API keys are enabled
// for the Clerk application. Our backend only accepts signed-in session tokens, never
// these keys, so the page is hidden: it would only confuse people.
export const userProfileProps = {
  apiKeysProps: { hide: true },
};
