import { Redirect } from "expo-router";

/** The reception desk moved into the staff console; this keeps old links and bookmarks working. */
export default function ReceptionRedirect() {
  return <Redirect href="/staff" />;
}
