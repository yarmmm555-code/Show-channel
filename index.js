(function (exports) {
  "use strict";

  const { registerCommand } = vendetta.commands;
  const { findByProps, findByName, findByStoreName } = vendetta.metro;
  const { after } = vendetta.patcher;
  const { showToast } = vendetta.ui.toasts;
  const { Linking } = vendetta.metro.common.ReactNative;

  const UserStore = findByStoreName("UserStore");
  const PermissionStore = findByStoreName("PermissionStore");
  const UserFetcher = findByProps("getUser", "fetchCurrentUser");
  const ProfileFetcher = findByProps("fetchProfile");

  let unregisters = [];
  let unpatches = [];

  async function getUser(id) {
    let user = UserStore.getUser(id);
    if (!user) {
      try {
        user = await UserFetcher.getUser(id);
      } catch (e) {}
    }
    return user;
  }

  const avatarUrl = (user) => {
    if (!user?.avatar) return null;
    const ext = user.avatar.startsWith("a_") ? "gif" : "png";
    return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=4096`;
  };

  const bannerUrl = (id, banner) => {
    if (!banner) return null;
    const ext = banner.startsWith("a_") ? "gif" : "png";
    return `https://cdn.discordapp.com/banners/${id}/${banner}.${ext}?size=4096`;
  };

  const idOption = {
    name: "id",
    displayName: "id",
    description: "User ID",
    displayDescription: "ايدي الشخص",
    type: 3,
    required: true,
  };

  const base = { applicationId: "-1", inputType: 1, type: 1, options: [idOption] };

  const plugin = {
    onLoad() {
      // ---------- /avatar ----------
      unregisters.push(
        registerCommand({
          ...base,
          name: "avatar",
          displayName: "avatar",
          description: "Open full size avatar",
          displayDescription: "فتح الأفتار بحجم كامل",
          async execute(args) {
            const id = String(args.find((a) => a.name === "id")?.value ?? "").trim();
            const user = await getUser(id);
            if (!user) return showToast("❌ ما لقيت هذا الايدي");
            const url = avatarUrl(user);
            if (!url) return showToast("ما عنده أفتار");
            Linking.openURL(url);
          },
        })
      );

      // ---------- /banner ----------
      unregisters.push(
        registerCommand({
          ...base,
          name: "banner",
          displayName: "banner",
          description: "Open full size banner",
          displayDescription: "فتح البانر بحجم كامل",
          async execute(args) {
            const id = String(args.find((a) => a.name === "id")?.value ?? "").trim();
            const user = await getUser(id);
            if (!user) return showToast("❌ ما لقيت هذا الايدي");
            let banner = user.banner;
            if (!banner && ProfileFetcher?.fetchProfile) {
              try {
                const p = await ProfileFetcher.fetchProfile(id, { withMutualGuilds: false });
                banner = p?.user?.banner ?? p?.body?.user?.banner;
              } catch (e) {}
            }
            const url = bannerUrl(id, banner);
            if (!url) return showToast("ما عنده بانر");
            Linking.openURL(url);
          },
        })
      );

      // ---------- ضغط الأفتار مباشرة (تجريبي) ----------
      try {
        const Avatar = findByName("Avatar", false);
        if (Avatar) {
          const patchTarget = Avatar.default ? Avatar : { default: Avatar };
          unpatches.push(
            after("default", patchTarget, (args, ret) => {
              try {
                const props = args[0];
                const user = props?.user;
                if (!user || !ret?.props) return ret;
                const orig = ret.props.onPress;
                ret.props.onPress = (...a) => {
                  const url = avatarUrl(user);
                  if (url) return Linking.openURL(url);
                  if (orig) return orig(...a);
                };
              } catch (e) {}
              return ret;
            })
          );
        } else {
          showToast("ضغط الأفتار غير متاح، استخدم /avatar");
        }
      } catch (e) {
        showToast("ضغط الأفتار غير متاح، استخدم /avatar");
      }

      // ---------- ShowHiddenChannels ----------
      try {
        unpatches.push(
          after("can", PermissionStore, (args, ret) => {
            if (String(args[0]) === "1024") return true;
            return ret;
          })
        );
      } catch (e) {
        showToast("تعذر تفعيل إظهار الرومات المخفية");
      }
    },

    onUnload() {
      unregisters.forEach((u) => u && u());
      unpatches.forEach((u) => u && u());
      unregisters = [];
      unpatches = [];
    },
  };

  exports.default = plugin;
  Object.defineProperty(exports, "__esModule", { value: true });
  return exports;
})({});
