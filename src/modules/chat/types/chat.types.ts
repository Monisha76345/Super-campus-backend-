import { CampusDirectory } from "src/modules/user/entity/campus-directory.model";
import { UserAccount } from "src/modules/user/entity/user.model";

export type ChatDirectoryUser = {
  directory: CampusDirectory;
  user: UserAccount;
  photoKey: string | null;
};

export type ChatDirectoryProfile = {
  directory: CampusDirectory;
  photoKey: string | null;
};

export type ChatDirectoryProfileMap = Map<string, ChatDirectoryProfile>;
