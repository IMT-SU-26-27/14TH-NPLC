"use client";

import { useMediaQuery } from "@/hooks/use-media-query";
import { usePanelSize } from "@/hooks/use-panel-size";

// Width of the statement beside the editor: the one the participant dragged it to, or the design's own width for the
// screen.
export function useProblemPanelWidth(active: boolean) {
  const wide = useMediaQuery("(min-width: 1440px)", true);
  const medium = useMediaQuery("(min-width: 1280px)", true);
  return usePanelSize("nplc:cp:problem-width", wide ? "560px" : medium ? "500px" : "400px", active);
}
