export type MatchListItem = {
  matchId: string;
  memberId: string;
  firstName: string;
  isVerified: boolean;
  photo: string | null;
  isNew: boolean;
};

/** What the "It's a match" screen shows. */
export type MatchMomentData = {
  matchId: string;
  firstName: string;
  theirPhoto: string | null;
  myPhoto: string | null;
};
