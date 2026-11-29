<?php

namespace Tests\Feature;

use App\Models\Produto;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FrontendContractsTest extends TestCase
{
    use RefreshDatabase;

    private function userWithRole(string $role): User
    {
        $user = User::create([
            'name' => 'Pessoa ' . $role,
            'email' => $role . '@gennus.test',
            'password' => 'SenhaSegura123',
        ]);
        $user->forceFill(['perfil' => $role])->save();
        return $user->fresh();
    }

    private function product(string $name, string $unit, string $stock = '10.000'): Produto
    {
        return Produto::create([
            'nome' => $name,
            'categoria' => 'Teste',
            'unidade' => $unit,
            'custo' => '20.50',
            'preco' => '30.90',
            'estoque' => $stock,
            'codigo_barras' => null,
        ]);
    }

    public function test_session_exposes_effective_gate_capabilities(): void
    {
        $this->actingAs($this->userWithRole('leitor'));
        $data = $this->getJson('/php/valida_sessao.php')->assertOk()->json('data');
        $this->assertSame('leitor', $data['perfil']);
        $this->assertContains('produtos.visualizar', $data['capacidades']);
        $this->assertNotContains('produtos.gravar', $data['capacidades']);
        $this->assertNotContains('usuarios.gerenciar', $data['capacidades']);
        $this->assertIsString($data['id']);
    }

    public function test_catalog_is_paginated_searched_and_hides_commercial_fields_from_reader(): void
    {
        $this->actingAs($this->userWithRole('leitor'));
        $this->product('Mouse Alpha', 'un');
        $this->product('Teclado Beta', 'kg');
        $response = $this->getJson('/php/produtos_paginados.php?per_page=1&q=Mouse&page=1')
            ->assertOk()->assertJsonPath('data.paginacao.total', 1)
            ->assertJsonCount(1, 'data.produtos');
        $item = $response->json('data.produtos.0');
        $this->assertSame('Mouse Alpha', $item['nome']);
        $this->assertIsString($item['id']);
        $this->assertArrayNotHasKey('custo', $item);
        $this->assertArrayNotHasKey('preco', $item);
    }

    public function test_dashboard_is_aggregated_by_unit_without_mixing_stock_quantities(): void
    {
        $this->actingAs($this->userWithRole('operador'));
        $this->product('Um', 'un', '0.000');
        $this->product('Dois', 'un', '12.000');
        $this->product('Tres', 'kg', '10.000');
        $response = $this->getJson('/php/dashboard_resumo.php')->assertOk()
            ->assertJsonPath('data.resumo.produtos_ativos', 3)
            ->assertJsonPath('data.resumo.produtos_zerados', 1);
        $byUnit = collect($response->json('data.por_unidade'))->keyBy('unidade');
        $this->assertSame(2, $byUnit['un']['total']);
        $this->assertSame(1, $byUnit['kg']['total']);
        $this->assertArrayNotHasKey('estoque_total', $response->json('data.resumo'));
    }

    public function test_reader_cannot_write_and_visitor_cannot_see_aggregates(): void
    {
        $this->getJson('/php/dashboard_resumo.php')->assertUnauthorized();
        $this->actingAs($this->userWithRole('leitor'));
        $this->postJson('/php/produto_novo.php', [])->assertForbidden();
        $this->getJson('/php/produtos_paginados.php?per_page=999')->assertUnprocessable();
    }
}
