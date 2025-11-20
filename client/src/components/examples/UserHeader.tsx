import UserHeader from "../UserHeader";

export default function UserHeaderExample() {
  return (
    <UserHeader
      username="Alice Wonder"
      fid={12345}
      currentStreak={7}
      totalCheckIns={42}
    />
  );
}
