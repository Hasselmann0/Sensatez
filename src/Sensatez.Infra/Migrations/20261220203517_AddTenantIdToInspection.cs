using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sensatez.Infra.Migrations
{
    /// <inheritdoc />
    public partial class AddTenantIdToInspection : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Usa ALTER TABLE ADD COLUMN com REFERENCES inline (suportado nativamente por SQLite/Turso
            // para colunas nullable) para evitar rebuild completo da tabela Inspections com DROP TABLE.
            migrationBuilder.Sql(
                """
                ALTER TABLE "Inspections" ADD COLUMN "TenantId" TEXT NULL REFERENCES "Tenants" ("Id") ON DELETE RESTRICT;
                """);

            migrationBuilder.CreateIndex(
                name: "IX_Inspections_TenantId",
                table: "Inspections",
                column: "TenantId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Inspections_Tenants_TenantId",
                table: "Inspections");

            migrationBuilder.DropIndex(
                name: "IX_Inspections_TenantId",
                table: "Inspections");

            migrationBuilder.DropColumn(
                name: "TenantId",
                table: "Inspections");
        }
    }
}
