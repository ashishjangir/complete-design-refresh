import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/accounting/")({
  beforeLoad: () => {
    throw redirect({ to: "/admin/accounting/account-heads" });
  },
});
