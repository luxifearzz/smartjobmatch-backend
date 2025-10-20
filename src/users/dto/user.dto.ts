import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class UserDto {
  @Expose()
  readonly id: string;
  @Expose()
  readonly email: string;
  @Expose()
  readonly profilePictureUrl?: string;
  @Expose()
  readonly role: string;
}
