import { auth } from "@/lib/auth/server";

// Redirects signed-out visitors only. Pages re-check with requireUser()/requireAdmin(); this is not the authorization layer.
// It also finishes Google sign-in (exchanges the OAuth verifier), so the social callbackURL must be a matched path.
export default auth.middleware({ loginUrl: "/auth/sign-in" });

export const config = {
  matcher: ["/account/:path*", "/wishlist", "/checkout/:path*", "/admin/:path*"],
};
