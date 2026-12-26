"use client";

import { createContext } from "react";

// Number of the submission being judged ("Submit #3"), or null. The workspace provides it to the statement, which the
// server renders and hands over as a finished element.
export const JudgingContext = createContext<number | null>(null);
