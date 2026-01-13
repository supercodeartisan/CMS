import { useEffect, useRef } from "react";
import { cmsApi, type User } from "../../api/cmsApi";
import { useNotifications } from "../../context/NotificationContext";

type RefetchUserOnFocusProps = {
  user: User | null;
  onUserUpdated: (user: User) => void;
};

/** Refetches user on window focus (e.g. after payment tab) and shows a notification when credits increase. */
export function RefetchUserOnFocus({ user, onUserUpdated }: RefetchUserOnFocusProps) {
  const { addNotification } = useNotifications();
  const prevCreditsRef = useRef<number>(user?.credits ?? 0);

  useEffect(() => {
    prevCreditsRef.current = user?.credits ?? 0;
  }, [user?.credits]);

  useEffect(() => {
    if (!user?.id) return;
    const onFocus = () => {
      cmsApi.auth.me().then((data) => {
        if (!data?.user) return;
        const newCredits = data.user.credits ?? 0;
        const prevCredits = prevCreditsRef.current;
        onUserUpdated(data.user);
        if (newCredits > prevCredits) {
          addNotification({
            type: "success",
            title: "Payment received",
            message: "Your balance has been updated.",
          });
        }
        prevCreditsRef.current = newCredits;
      }).catch(() => {});
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [user?.id, onUserUpdated, addNotification]);

  return null;
}
