/** Body of POST /platform/user/login (web clients get HTTP-only cookies, no tokens). */
export type PlatformSignInRequest = {
  email: string;
  password: string;
};

export type PlatformSignInResponse = {
  user: { id: string; displayName: string };
  isPlatform: boolean;
  isBootstrap: boolean;
};

/** Always 202: the API never reveals whether the email has an account. */
export type ForgotPasswordResponse = {
  message: string;
};

export type StatusBannerKind = "error" | "success";

export type StatusBannerState = {
  kind: StatusBannerKind;
  title: string;
  message: string;
};
