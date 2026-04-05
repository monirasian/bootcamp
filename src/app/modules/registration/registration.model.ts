export interface RegistrationPayload {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  avatar?: File;
}

export interface RegistrationResult {
  ok: boolean;
  message: string;
  fieldErrors?: {
    email?: string;
    username?: string;
  };
}
