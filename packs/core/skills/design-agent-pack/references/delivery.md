# Pack delivery and compatibility

## File-based skills and a separately connected MCP

Use this option when the target hosts already load skills from disk or get them from a repository. State how the skill is installed, how the MCP server is connected, the supported transport and the access setup for each host. The host discovers the skill by its metadata, and the MCP tools — through the connected server. Check both paths independently.

## A pack in multi-agent-kit

Keep the sources in `packs/<pack>/` of the chosen source. If a suitable pack already exists, add the artifacts there. For project configuration use the local layer set up in the repository, if the changes are needed only by this project.

```text
packs/<pack>/
  pack.json                        # optional description and default vars values
  skills/<skill>/SKILL.md
  skills/<skill>/references/       # materials the skill reads
  mcp/<integration>.json           # an object with the mcpServers key, if the pack defines a connection
```

`mcp/<integration>.json` describes a connection to an already existing server. Build and distribute the server implementation, if one is needed, with the means of its own project. Check which connection settings the generator carries over to each target host. For environment parameters use the `vars` mechanism with neutral defaults for non-secret data. Pass secrets through the authorization settings or the environment that the target host actually supports.

To check the source pack run `lint` through the repository's CLI. Connect the source in a test project, run `sync` and `check`. Look at the generated paths and configuration in the project, and make fixes in the source layer. For the current format consult `docs/pack-format.md` in the multi-agent-kit source repository.

## Skills over MCP

Choose this option if skills have to be discovered and loaded from a server. For each target host check the version, support for the `io.modelcontextprotocol/skills` extension and a compatible MCP revision. The presence of ordinary MCP Tools or Resources does not by itself confirm skill support. For a host without the extension, the file-based option provided can be tested with the same tool server. [MCP extension support matrix](https://modelcontextprotocol.io/extensions/client-matrix).

When implementing, consult the current specification of the extension. The server declares the extension and support for Resources. The client discovers skills through `skills/list`, gets the details and the file list of a single skill through `skills/get`, and reads `SKILL.md` and the needed files through `resources/read`. Files are usually addressed through `skill://`. The host selects a skill by metadata, loads files as needed and applies its own trust and activation rules. Check that the instructions are loaded from the expected server and that reading a skill does not by itself extend permissions. [Skills extension specification](https://github.com/modelcontextprotocol/ext-skills/blob/main/specification/beta/skills.mdx), [SEP-2640](https://modelcontextprotocol.io/seps/2640-skills-extension).

## If others will install the pack

Record in the distribution format the supported hosts and versions, the versions of the skills and of the servers they depend on, the required permissions and the update procedure. Tie the skill version to a range of tool contract versions if they are released separately. For a registry or a marketplace, additionally define the pack's identifier and provenance, the rules for granting access and the rollback method. The manifest schema is defined by the delivery system. For your own loader you can define it yourself, including in `pack.yaml`.
