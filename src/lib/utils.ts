export { cn } from "cn"

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", trailingZeroDisplay: "stripIfInteger" })

/** 6800 -> "$68", 6850 -> "$68.50" */
export const formatPrice = (cents: number) => usd.format(cents / 100)

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })

/** "2026-12-06" or an ISO timestamp -> "Dec 6, 2026" */
export const formatDate = (d: string | Date) => dateFmt.format(new Date(d))
