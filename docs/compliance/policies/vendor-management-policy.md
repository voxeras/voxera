# Vendor management policy

**Version:** 0.1 (draft) · **Owner:** Finance / founder · **Approver:** Founder

## 1. Scope

Every third party that stores or processes customer data, runs part of the service, or that we pay for the product (the "vendors"). The current list is the [vendor register](../vendors.md).

## 2. Before signing

| Check | Required for |
|---|---|
| Security review: SOC 2 / ISO 27001 report or a security questionnaire | Every vendor that touches customer data |
| Data processing agreement, with sub-processor list and data location | Every vendor that processes personal data |
| Contract checklist in [vendor-evaluation.md §4](../../roadmap/vendor-evaluation.md) (data use, retention, deletion on termination, breach notice, liability, price locks) | Every vendor that touches customer data |
| Budget owner and monthly budget | Every paid vendor |

## 3. While in use

- Each vendor is configured in admin → Vendors: keys (encrypted), on/off, rollout, budget with hard cap, and second-person approval for paid vendors and budget increases.
- Spend, usage and output quality are tracked per vendor (usage, bills with reconciliation against metering, value scores, usage pulled from vendor APIs every 6 hours with a flag over a 10% gap).
- Budget alerts at 50%, 80% and 100%.

## 4. Yearly review

Every 12 months for each vendor in the register: still needed? security report current? any incidents? spend and value acceptable? Record the outcome in the compliance platform.

## 5. Offboarding

Switch the vendor off in the admin console, remove its keys, confirm in writing that our data was deleted or returned, update the register and the privacy policy's sub-processor list.
