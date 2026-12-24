/** Runs before first paint: on your own address, the 404 never shows first. */
export const MINE_EARLY = `(function(){var c=/(?:^|; *)bt_in=([^;]+)/.exec(document.cookie),u=/\\/u\\/([^/]+)\\/?$/.exec(location.pathname);if(c&&u&&decodeURIComponent(c[1])===u[1])document.documentElement.setAttribute("data-mine","")})()`;
