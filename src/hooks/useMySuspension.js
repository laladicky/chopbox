import { useEffect, useState } from "react";
import { isMyAccountSuspended } from "@/services/suspensions";

export default function useMySuspension() {
  const [isSuspended, setIsSuspended] = useState(false);

  useEffect(() => {
    let isMounted = true;

    isMyAccountSuspended()
      .then((value) => {
        if (isMounted) setIsSuspended(value);
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  return isSuspended;
}
