/** Fourni par le greffon « empreintes-assets » de vite.config.ts : chemin « assets/… » → empreinte du contenu. */
declare module 'virtual:empreintes-assets' {
  const empreintes: Record<string, string>;
  export default empreintes;
}
