/**
 * Support page. Explains what running VOLO actually costs.
 */

import DonationSection from "@/components/DonationSection";

export default function DonationsPage() {
  return (
    <div className="p-8 overflow-auto min-h-dvh bg-gradient-to-br from-background via-background to-card">
      <div className="max-w-3xl mx-auto space-y-10">
        <header>
          <h1 className="fluid-h2 ruled">Support VOLO</h1>
        </header>

        <div className="space-y-4 leading-relaxed" style={{ color: "hsl(var(--bg3-main))" }}>
          <p>
            VOLO costs almost nothing to run. The site is static, the sorting
            happens in your browser, and the hosting tier is free, so the only
            bill is the domain name.
          </p>
          <p>
            It does cost time. Orders that would pull the agreement figure down
            need looking at by hand, the masterlist needs keeping in shape as
            patches land, and there are features still to build. If VOLO saved
            you an evening and you feel like buying me a coffee, that is what
            these are for. There are no
            tiers and no perks, and it all stays free either way.
          </p>
          <p>
            If you would rather give something more useful than money, play on
            an order and submit it from the Submit page. Played orders are what
            the sorter learns from.
          </p>
        </div>

        <DonationSection variant="buttons" />
      </div>
    </div>
  );
}
