export default function StatusBanner({ status }) {
  if (!status?.message) {
    return null;
  }

  return (
    <div className={`message ${status.type ?? "info"}`}>
      {status.message}
    </div>
  );
}
