export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/")) {
      return Response.json({
        success: true,
        message: "SIPANDU API aktif"
      });
    }

    return env.ASSETS.fetch(request);
  }
};