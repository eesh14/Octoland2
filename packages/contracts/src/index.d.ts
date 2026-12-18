export type HealthResponse = {
  service: 'octoland-api';
  status: 'ok';
  multiplayer: 'not-configured';
  database: 'configured' | 'not-configured';
};

export type AvatarConfig = {
  hairColor: `#${string}`;
  uniformColor: `#${string}`;
  style: 'bow' | 'spiky' | 'long' | 'fox';
};
