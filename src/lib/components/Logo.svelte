<script lang="ts">
  // The wordmark «تبيان» (design A «الضبط»): the letters in ink, set in Fustat and drawn as outlines (no font file),
  // with two vowel dots in red, as Abu al-Aswad's dotting set the vowels in a colour unlike the ink and the Basran
  // dotters after him used red (al-Dani, «المحكم», pp. 4, 20). The red dots at every size (the owner’s decision, D98);
  // only where one ink is all there is (forced colours, one-colour print) does the one-ink version draw al-Khalil's
  // vowel strokes instead, so the vowels never read as letter dots.
  // Outlines from the designer's build_brand.py (brand.js), coordinates rounded to 0.1 unit.
  import { appNamePlain } from '../config.ts';

  let { mono = false, label = appNamePlain }: { mono?: boolean; label?: string | null } = $props();
</script>

<svg
  class={['logo', { mono }]}
  viewBox="40 -761 1740 1134"
  role={label ? 'img' : undefined}
  aria-label={label ?? undefined}
  aria-hidden={label ? undefined : 'true'}
>
  <path
    fill="currentColor"
    d="M273.8 -301Q250 -301 233.5 -317Q217 -333 217 -356.8Q217 -380.6 233.7 -397.3Q250.4 -414 274.2 -414Q298 -414 314.5 -397.3Q331 -380.6 331 -356.8Q331 -333 314.3 -317Q297.6 -301 273.8 -301ZM275 231Q160 231 100 162Q40 93 40 -29V-78L157 -94L160 -86V-29Q160 44 188.5 78Q217 112 275 112Q337 112 368.5 76.5Q400 41 400 -29V-346L532 -362L535 -354V-29Q535 52 502 110.5Q469 169 410.5 200Q352 231 275 231ZM670 0V-745L802 -761L805 -753.4V-119H891V0ZM919.8 209Q896 209 879.5 193Q863 177 863 153.2Q863 129.4 879.7 112.7Q896.4 96 920.2 96Q944 96 960.5 112.7Q977 129.4 977 153.2Q977 177 960.3 193Q943.6 209 919.8 209ZM1047.8 209Q1024 209 1007.5 193Q991 177 991 153.2Q991 129.4 1007.7 112.7Q1024.4 96 1048.2 96Q1072 96 1088.5 112.7Q1105 129.4 1105 153.2Q1105 177 1088.3 193Q1071.6 209 1047.8 209ZM891 0Q880 0 875.5 -17.5Q871 -35 871 -61Q871 -87 875.5 -103Q880 -119 891 -119H1027L983 -95Q982 -128 979.5 -172.5Q977 -217 977 -265V-346L1109 -362L1112 -354V-247Q1112 -207 1114 -166Q1116 -125 1119 -93L1072 -119H1198V0ZM1290.8 209Q1267 209 1250.5 193Q1234 177 1234 153.2Q1234 129.4 1250.7 112.7Q1267.4 96 1291.2 96Q1315 96 1331.5 112.7Q1348 129.4 1348 153.2Q1348 177 1331.3 193Q1314.6 209 1290.8 209ZM1198 0Q1187 0 1182.5 -17.5Q1178 -35 1178 -61Q1178 -87 1182.5 -103Q1187 -119 1198 -119H1334L1290 -95Q1289 -128 1286.5 -172.5Q1284 -217 1284 -265V-441L1416 -457L1419 -449V-247Q1419 -207 1421 -166Q1423 -125 1426 -93L1379 -119H1505V0ZM1594.8 -469Q1571 -469 1554.5 -485Q1538 -501 1538 -524.8Q1538 -548.6 1554.7 -565.3Q1571.4 -582 1595.2 -582Q1619 -582 1635.5 -565.3Q1652 -548.6 1652 -524.8Q1652 -501 1635.3 -485Q1618.6 -469 1594.8 -469ZM1722.8 -469Q1699 -469 1682.5 -485Q1666 -501 1666 -524.8Q1666 -548.6 1682.7 -565.3Q1699.4 -582 1723.2 -582Q1747 -582 1763.5 -565.3Q1780 -548.6 1780 -524.8Q1780 -501 1763.3 -485Q1746.6 -469 1722.8 -469ZM1505 0Q1494 0 1489.5 -17.5Q1485 -35 1485 -61Q1485 -87 1489.5 -103Q1494 -119 1505 -119H1631L1597 -95Q1596 -128 1593.5 -172.5Q1591 -217 1591 -265V-346L1723 -362L1726 -354V-247Q1726 -206 1728.5 -165Q1731 -124 1733.5 -89.5Q1736 -55 1738.5 -34.5Q1741 -14 1741 -14L1726 0Z"
  />
  <circle class="dot" cx="1659.0" cy="299.4" r="73.45" />
  <circle class="dot" cx="984.0" cy="-687.5" r="73.45" />
  <rect class="stroke" x="1584.0" y="279.4" width="150" height="40" rx="20" transform="rotate(-15 1659.0 299.4)" />
  <rect class="stroke" x="909.0" y="-707.5" width="150" height="40" rx="20" transform="rotate(-15 984.0 -687.5)" />
</svg>

<style>
  .logo {
    display: block;
    block-size: 100%;
    inline-size: auto;
    color: var(--ink);
  }
  .dot {
    fill: var(--red);
  }
  .stroke {
    fill: currentColor;
    display: none;
  }
  .mono .dot {
    display: none;
  }
  .mono .stroke {
    display: inline;
  }
  @media (forced-colors: active) {
    .dot {
      display: none;
    }
    .stroke {
      display: inline;
      fill: CanvasText;
    }
    path {
      fill: CanvasText;
    }
  }
</style>
