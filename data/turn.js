/* TURN relay (Metered, free plan, hard-capped: if the monthly quota runs out the relay just stops, no charges)
   for phones that can't reach the big screen directly (cellular, guest Wi-Fi, iCloud Private Relay).
   This is a TURN login, not an account password: any web page that uses a relay has to ship one.
   Rotate it in the Metered dashboard (TURN Server > Credentials) if it is ever abused. */
window.PTD_TURN = [
  { urls: 'stun:stun.relay.metered.ca:80' },
  {
    urls: [
      'turn:global.relay.metered.ca:80',
      'turn:global.relay.metered.ca:80?transport=tcp',
      'turn:global.relay.metered.ca:443',
      'turns:global.relay.metered.ca:443?transport=tcp'
    ],
    username: 'a474ee73fd715109ec8c6641',
    credential: 'c1mM7DOlXDI0Oo4J'
  }
];
