// Profile pictures come from the API (it falls back to AREDL's default avatar).
export const AVATAR_DEFAULT = "/assets/avatar_default.svg";
export const avatarUrl = (name: string) => "/api/v2/avatars/" + encodeURIComponent(name);
