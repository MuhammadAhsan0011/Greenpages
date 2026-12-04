// Server Component: hands AdSlot the current ad list while the page is being
// rendered, so the banner (or the scrolling row's height) is already in the
// HTML and the page doesn't jump when it appears. Use it for placements high up
// on a page; further down, a plain <AdSlot> is enough.
import AdSlot from "./AdSlot";
import { getAdSlotConfig } from "@/lib/adsServer";

export default async function ServerAdSlot(props) {
  return <AdSlot {...props} initial={await getAdSlotConfig(props.slot)} />;
}
