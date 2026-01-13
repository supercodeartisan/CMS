import type { User } from "../../api/cmsApi";
import { ProfileDialog } from "./ProfileDialog";

type AccountDetailsModalProps = {
  user: User;
  onClose: () => void;
  onUserUpdated: (user: User) => void;
};

export function AccountDetailsModal({ user, onClose, onUserUpdated }: AccountDetailsModalProps) {
  return <ProfileDialog user={user} onClose={onClose} onUserUpdated={onUserUpdated} />;
}
