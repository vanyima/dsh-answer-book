/**
 * Host half of the plugin: deliberately empty.
 *
 * All behaviour lives in `./client`: a small draggable book parked in
 * `shell.overlay`, and the full-screen spread it opens. This entry still has to
 * exist, because dsh-client-modules only serves the browser half of packages
 * that appear in the Loader tree, and this package's patch row is what puts it
 * there.
 *
 * @param _ctx - host context, unused.
 */
export function apply(_ctx) {}
