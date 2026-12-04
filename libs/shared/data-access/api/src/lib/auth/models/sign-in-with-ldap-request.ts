import { Expose } from 'class-transformer';

export class SignInWithLdapRequest {
  @Expose()
  public user: string;

  @Expose()
  public password: string;

  constructor(request: Partial<SignInWithLdapRequest>) {
    Object.assign(this, request);
  }
}
