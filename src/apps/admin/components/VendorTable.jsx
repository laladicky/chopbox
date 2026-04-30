import { useEffect, useMemo, useState } from "react";
import useVendorApplications from "@/apps/admin/hooks/useVendorApplications";

const statusStyles = {
  approved: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
  rejected: "bg-rose-50 text-rose-700 ring-rose-600/20",
  action_needed: "bg-orange-50 text-orange-700 ring-orange-600/20",
};

const statusLabels = {
  approved: "Approved",
  pending: "Pending",
  rejected: "Rejected",
  action_needed: "Action needed",
};

function formatDate(value) {
  if (!value) {
    return "Not recorded";
  }

  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

function statusBadge(status) {
  const className =
    statusStyles[status] ?? "bg-zinc-50 text-zinc-700 ring-zinc-600/20";

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${className}`}
    >
      {statusLabels[status] ?? status}
    </span>
  );
}

function DetailRow({ label, value }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">
        {label}
      </dt>
      <dd className="text-sm text-zinc-900">{value || "Not provided"}</dd>
    </div>
  );
}

export default function VendorTable() {
  const {
    applications,
    isLoading,
    error,
    refetch,
    updateApplicationStatus,
  } = useVendorApplications();
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [isReviewing, setIsReviewing] = useState(false);

  const selectedFreshApplication = useMemo(() => {
    if (!selectedApplication) {
      return null;
    }

    return (
      applications.find((application) => application.id === selectedApplication.id) ??
      selectedApplication
    );
  }, [applications, selectedApplication]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setSelectedApplication(null);
      }
    }

    if (selectedApplication) {
      window.addEventListener("keydown", handleKeyDown);
    }

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedApplication]);

  async function handleReview(newStatus) {
    if (!selectedFreshApplication) {
      return;
    }

    setActionError(null);
    setIsReviewing(true);

    try {
      const result = await updateApplicationStatus(
        selectedFreshApplication.id,
        newStatus
      );

      if (!result.success) {
        setActionError(result.error ?? "Unable to update application.");
        return;
      }

      setSelectedApplication(null);
    } catch (reviewError) {
      setActionError(reviewError.message ?? "Unable to update application.");
    } finally {
      setIsReviewing(false);
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
      <div className="flex flex-col gap-4 border-b border-zinc-200 px-6 py-5 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-zinc-950">
            Vendor Applications
          </h2>
          <p className="mt-1 text-sm text-zinc-500">
            Review incoming kitchen applications and update approval status.
          </p>
        </div>

        <button
          type="button"
          onClick={refetch}
          className="inline-flex h-10 items-center justify-center rounded-full border border-zinc-300 px-4 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isLoading}
        >
          {isLoading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {error ? (
        <div className="border-b border-red-100 bg-red-50 px-6 py-4 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-zinc-200">
          <thead className="bg-zinc-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Business Name
              </th>
              <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Campus Zone
              </th>
              <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Date Applied
              </th>
              <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Status
              </th>
              <th className="px-6 py-3 text-right text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Action
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-zinc-100 bg-white">
            {isLoading ? (
              <tr>
                <td className="px-6 py-10 text-center text-sm text-zinc-500" colSpan={5}>
                  Loading vendor applications...
                </td>
              </tr>
            ) : null}

            {!isLoading && applications.length === 0 ? (
              <tr>
                <td className="px-6 py-10 text-center text-sm text-zinc-500" colSpan={5}>
                  No vendor applications found.
                </td>
              </tr>
            ) : null}

            {!isLoading
              ? applications.map((application) => (
                  <tr
                    key={application.id}
                    className="cursor-pointer transition hover:bg-zinc-50"
                    onClick={() => {
                      setActionError(null);
                      setSelectedApplication(application);
                    }}
                  >
                    <td className="whitespace-nowrap px-6 py-4">
                      <div className="text-sm font-medium text-zinc-950">
                        {application.business_name}
                      </div>
                      <div className="mt-1 text-sm text-zinc-500">
                        {application.cuisine_type}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4">
                      <div className="text-sm text-zinc-900">
                        {application.operating_area || "Not provided"}
                      </div>
                      <div className="mt-1 text-sm text-zinc-500">
                        {application.campus}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-zinc-600">
                      {formatDate(application.created_at ?? application.submitted_at)}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4">
                      {statusBadge(application.status)}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-right">
                      <button
                        type="button"
                        className="inline-flex h-9 items-center justify-center rounded-full bg-zinc-950 px-4 text-sm font-medium text-white transition hover:bg-zinc-800"
                        onClick={(event) => {
                          event.stopPropagation();
                          setActionError(null);
                          setSelectedApplication(application);
                        }}
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))
              : null}
          </tbody>
        </table>
      </div>

      {selectedFreshApplication ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/50 p-4 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="vendor-application-title"
          onClick={() => setSelectedApplication(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-6 border-b border-zinc-200 px-6 py-5">
              <div className="min-w-0">
                <p className="text-sm font-medium text-zinc-500">
                  Vendor application
                </p>
                <h3
                  id="vendor-application-title"
                  className="mt-1 text-2xl font-semibold tracking-tight text-zinc-950"
                >
                  {selectedFreshApplication.business_name}
                </h3>
              </div>
              <button
                type="button"
                className="rounded-full p-2 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900"
                onClick={() => setSelectedApplication(null)}
                aria-label="Close application review"
              >
                X
              </button>
            </div>

            <div className="max-h-[70vh] overflow-y-auto px-6 py-6">
              <div className="mb-6 flex flex-wrap items-center gap-3">
                {statusBadge(selectedFreshApplication.status)}
                <span className="text-sm text-zinc-500">
                  Applied {formatDate(selectedFreshApplication.created_at ?? selectedFreshApplication.submitted_at)}
                </span>
              </div>

              <dl className="grid gap-5 sm:grid-cols-2">
                <DetailRow label="Applicant Name" value={selectedFreshApplication.contact_name} />
                <DetailRow label="Phone" value={selectedFreshApplication.phone} />
                <DetailRow label="Email" value={selectedFreshApplication.email} />
                <DetailRow label="Campus" value={selectedFreshApplication.campus} />
                <DetailRow label="Campus Zone" value={selectedFreshApplication.operating_area} />
                <DetailRow label="Cuisine Type" value={selectedFreshApplication.cuisine_type} />
              </dl>

              <div className="mt-6 rounded-2xl border border-zinc-200 bg-zinc-50 p-5">
                <h4 className="text-sm font-semibold text-zinc-950">
                  Description / Kitchen Details
                </h4>
                <p className="mt-2 whitespace-pre-line text-sm leading-6 text-zinc-600">
                  {selectedFreshApplication.business_description || "Not provided"}
                </p>
              </div>

              {actionError ? (
                <div className="mt-6 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {actionError}
                </div>
              ) : null}
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-zinc-200 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                className="inline-flex h-10 items-center justify-center rounded-full border border-zinc-300 px-4 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
                onClick={() => setSelectedApplication(null)}
              >
                Close
              </button>

              {selectedFreshApplication.status === "pending" ? (
                <div className="flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    className="inline-flex h-10 items-center justify-center rounded-full border border-red-200 bg-red-50 px-5 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
                    onClick={() => handleReview("rejected")}
                    disabled={isReviewing}
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-10 items-center justify-center rounded-full bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                    onClick={() => handleReview("approved")}
                    disabled={isReviewing}
                  >
                    Approve
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
