export class CompanyDto {
  id!: string;
  name!: string;
  description!: string | null;
  website!: string | null;
  logoUrl!: string | null;
  industry!: string | null;
  createdAt!: Date;
  updatedAt!: Date;
}
