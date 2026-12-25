import type { CurrentUser } from "@/types/auth";

export type ProfileFormProps = {
  user: Pick<CurrentUser, "id" | "full_name" | "email">;
};
