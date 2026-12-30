import { Column, Entity, PrimaryColumn } from "typeorm";
import { BaseCamelCase } from "src/core/models/base.model";
import { AccountStatus } from "./enums/account-status.enum";

@Entity({ name: "user" })
export class UserAccount extends BaseCamelCase {
  @PrimaryColumn({ type: "varchar", length: 36 })
  id: string;

  @Column({ type: "varchar", length: 36 })
  directoryId: string;

  @Column({ type: "varchar", length: 255 })
  loginId: string;

  /** Apple Sign-In immutable user identifier (`sub` claim). Nullable until linked on iOS. */
  @Column({ type: "varchar", length: 255, nullable: true })
  appleSub: string | null;

  @Column({ type: "varchar", length: 255 })
  passwordHash: string;

  @Column({ type: "enum", enum: AccountStatus, default: AccountStatus.ACTIVE })
  status: AccountStatus;

  @Column({ type: "varchar", length: 20, default: "dark" })
  theme: string;

  @Column({ type: "boolean", default: false })
  changePasswordRequired: boolean;

  @Column({ type: "datetime", precision: 6, nullable: true })
  lastLoggedIn: Date | null;

  /** Reason selected when the user requested account deletion. */
  @Column({ type: "varchar", length: 100, nullable: true })
  deletionReason: string | null;

  /** Free-text detail when reason is "others". */
  @Column({ type: "varchar", length: 500, nullable: true })
  deletionReasonDetail: string | null;
}
