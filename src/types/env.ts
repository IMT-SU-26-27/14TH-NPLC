import type { z } from "zod";
import type { serverEnvSchema } from "@/lib/validations/env";

export type ServerEnv = z.infer<typeof serverEnvSchema>;
