export type HealthResponse = {
  service: 'octoland-api';
  status: 'ok';
  multiplayer: 'not-configured';
  database: 'not-configured';
};

export type AvatarConfig = {
  hairColor: `#${string}`;
  uniformColor: `#${string}`;
  style: 'bow' | 'spiky' | 'long' | 'fox';
};
