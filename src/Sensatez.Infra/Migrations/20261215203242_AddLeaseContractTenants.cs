using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sensatez.Infra.Migrations
{
    /// <inheritdoc />
    public partial class AddLeaseContractTenants : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "LeaseContractTenants",
                columns: table => new
                {
                    LeaseContractId = table.Column<Guid>(type: "TEXT", nullable: false),
                    TenantId = table.Column<Guid>(type: "TEXT", nullable: false),
                    IsPrimary = table.Column<bool>(type: "INTEGER", nullable: false),
                    SortOrder = table.Column<int>(type: "INTEGER", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LeaseContractTenants", x => new { x.LeaseContractId, x.TenantId });
                    table.ForeignKey(
                        name: "FK_LeaseContractTenants_LeaseContracts_LeaseContractId",
                        column: x => x.LeaseContractId,
                        principalTable: "LeaseContracts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_LeaseContractTenants_Tenants_TenantId",
                        column: x => x.TenantId,
                        principalTable: "Tenants",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_LeaseContractTenants_TenantId",
                table: "LeaseContractTenants",
                column: "TenantId");

            migrationBuilder.Sql(
                """
                INSERT INTO "LeaseContractTenants" ("LeaseContractId", "TenantId", "IsPrimary", "SortOrder", "CreatedAt")
                SELECT "Id", "TenantId", 1, 0, "CreatedAt"
                FROM "LeaseContracts"
                WHERE "TenantId" IS NOT NULL
                  AND NOT EXISTS (
                      SELECT 1 FROM "LeaseContractTenants" lct
                      WHERE lct."LeaseContractId" = "LeaseContracts"."Id"
                        AND lct."TenantId" = "LeaseContracts"."TenantId"
                  );
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "LeaseContractTenants");
        }
    }
}
