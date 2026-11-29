<?php
namespace App\Http\Controllers;
use Illuminate\Support\Facades\Validator;
use App\Modules\Produtos\Actions\GetProduto;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use App\Modules\Produtos\Actions\CreateProduto;
use App\Modules\Produtos\Actions\UpdateProduto;
use App\Modules\Produtos\Actions\DeleteProduto;
use App\Modules\Produtos\Actions\RestoreProduto;
use DomainException;
use App\Models\Produto;
use Illuminate\Validation\Rule;
use Illuminate\Support\Facades\Gate;



final class ProdutoController extends Controller
{
    public function index(Request $request, GetProduto $action): JsonResponse
    {
        $id = $request->query('id');
        if ($id !== null){
            $validator = Validator::make(['id' => $id], [
                'id' => ['required', 'integer', 'min:1']
            ]);
            if ($validator->fails()){
                return response()->json([
                    'status' => 'nok',
                    'mensagem' => 'ID do produto invalido',
                    'data' => []   
                ], 422);
            }
        }
        try {
            $produtos = $action->execute($id === null ? null : (int) $id);
        } catch (ModelNotFoundException $e){
            return response()->json([
                'status' => 'nok',
                'mensagem' => 'Produto nao encontrado',
                'data' => []
            ], 404);
        }
        return response()->json([
            'status' => 'ok',
            'mensagem' => 'Consulta realizada com sucesso',
            'data' => $produtos->map(fn (Produto $item): array =>
                self::serializarProduto(
                    $item,
                    Gate::forUser(request()->user())->allows('produtos.gravar')
                )
            )->all()
        ]);
    }
    public function store(Request $request, CreateProduto $action): JsonResponse
    {
        try {
            $produto = $action->execute($request->all());
            return response()->json([
                'status' => 'ok',
                'mensagem' => 'Produto cadastrado com sucesso',
                'data' => self::serializarProduto($produto)
            ], 201);
        } catch (ValidationException $e){
            return $this->erro(
                $e->validator->errors()->first(),
                422
            );
        }
    }
    public function update(Request $request, UpdateProduto $action): JsonResponse
    {
        $validator = Validator::make(['id' => $request->query('id')], [
            'id' => ['required', 'integer', 'min:1']
        ]);
        if($validator->fails()){
            return response()->json([
                'status' => 'nok',
                'mensagem' => 'ID do produto invalido',
                'data' => []
            ], 422);
        }
        try {
            $produto = $action->execute((int) $validator->validated()['id'], $request->all());
            return response()->json([
                'status' => 'ok',
                'mensagem' => 'Produto atualizado com sucesso',
                'data' => self::serializarProduto($produto)
            ], 200);
        } catch (ModelNotFoundException $e){
            return response()->json([
                'status' => 'nok',
                'mensagem' => 'Produto nao encontrado',
                'data' => []
            ],404);
        } catch(ValidationException $e){
            return response()->json([
                'status' => 'nok',
                'mensagem' => $e->validator->errors()->first(),
                'data' => []
            ], 422);
        }
    }
    public function destroy(Request $request, DeleteProduto $action): JsonResponse
    {
        try {
            $id = $this->validarId($request);
            $action->execute($id, $request->user());
            return response()->json([
                'status' => 'ok',
                'mensagem' => 'Produto arquvido com sucesso',
                'data' => []
            ]);
        } catch (ValidationException $e){
            return $this->erro($e->validator->errors()->first(), 422);
        } catch (ModelNotFoundException $e){
            return $this->erro('Produto nao encontrado', 404);
        }
    }
    public function restore(Request $request, RestoreProduto $action): JsonResponse
    {
        try {
            $id = $this->validarId($request);
            $produto = $action->execute($id, $request->user());
            return response()->json([
                'status' => 'ok',
                'mensagem' => 'Produto restaurado com sucesso',
                'data' => self::serializarProduto($produto),
            ]);
        } catch (ValidationException $e){
            return $this->erro($e->errors()?collect($e->errors())->flatten()->first() : 'Dados invalidos.', 422);
        } catch (ModelNotFoundException $e){
            return $this->erro('produto nao encontrado.', 404);
        } catch (DomainException $e){
            return $this->erro($e->getMessage(), 410);
        }
    }

    /**
     * Contrato P0 B08: paginação e busca são executadas no MySQL,
     * nunca por download integral no navegador.
     */
    public function paginados(Request $request): JsonResponse
    {
        $filtros = $request->validate([
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'between:1,50'],
            'q' => ['sometimes', 'nullable', 'string', 'max:120'],
            'categoria' => ['sometimes', 'nullable', 'string', 'max:120'],
            'unidade' => ['sometimes', 'nullable', Rule::in(['un', 'kg', 'L'])],
            'sort' => ['sometimes', Rule::in(['id', 'nome', 'categoria', 'unidade', 'estoque', 'created_at'])],
            'order' => ['sometimes', Rule::in(['asc', 'desc'])],
        ]);

        $consulta = Produto::query();
        if (filled($filtros['q'] ?? null)) {
            $texto = trim($filtros['q']);
            $consulta->where(function ($query) use ($texto) {
                $query->where('nome', 'like', '%' . $texto . '%')
                      ->orWhere('codigo_barras', 'like', '%' . $texto . '%');
            });
        }
        if (filled($filtros['categoria'] ?? null)) {
            $consulta->where('categoria', $filtros['categoria']);
        }
        if (filled($filtros['unidade'] ?? null)) {
            $consulta->where('unidade', $filtros['unidade']);
        }

        $campo = $filtros['sort'] ?? 'id';
        $ordem = $filtros['order'] ?? 'desc';
        $consulta->orderBy($campo, $ordem);
        if ($campo !== 'id') {
            $consulta->orderBy('id');
        }
        $pagina = $consulta->paginate((int)($filtros['per_page'] ?? 20));

        return response()->json([
            'status' => 'ok',
            'mensagem' => 'Consulta paginada realizada com sucesso',
            'data' => [
                'produtos' => $pagina->getCollection()
                    ->map(fn (Produto $item): array => self::serializarProduto(
                        $item,
                        Gate::forUser($request->user())->allows('produtos.gravar')
                    ))
                    ->all(),
                'paginacao' => [
                    'pagina_atual' => $pagina->currentPage(),
                    'por_pagina' => $pagina->perPage(),
                    'total' => $pagina->total(),
                    'ultima_pagina' => $pagina->lastPage(),
                ],
            ],
        ])->header('Cache-Control', 'private, no-store');
    }

    /**
     * B12: agregados oficiais. Preserva unidades; kg, L e un
     * nunca são somados em um único indicador de estoque.
     */
    public function resumo(): JsonResponse
    {
        $agrupado = Produto::query()
            ->select('unidade', 'categoria')
            ->selectRaw('COUNT(*) AS total')
            ->selectRaw('SUM(CASE WHEN estoque = 0 THEN 1 ELSE 0 END) AS zerados')
            ->groupBy('unidade', 'categoria')
            ->orderBy('unidade')
            ->orderBy('categoria')
            ->get();

        $porUnidade = [];
        $porCategoria = [];
        foreach ($agrupado as $grupo) {
            $unidade = (string)$grupo->unidade;
            $categoria = $grupo->categoria ?: 'Sem categoria';
            $total = (int)$grupo->total;
            $zerados = (int)$grupo->zerados;
            if (!isset($porUnidade[$unidade])) {
                $porUnidade[$unidade] = ['unidade' => $unidade, 'total' => 0, 'zerados' => 0];
            }
            $porUnidade[$unidade]['total'] += $total;
            $porUnidade[$unidade]['zerados'] += $zerados;
            $chave = $categoria . '|' . $unidade;
            $porCategoria[$chave] = [
                'categoria' => $categoria, 'unidade' => $unidade,
                'total' => $total, 'zerados' => $zerados,
            ];
        }

        return response()->json([
            'status' => 'ok',
            'mensagem' => 'Resumo operacional consultado',
            'data' => [
                'resumo' => [
                    'produtos_ativos' => array_sum(array_column($porUnidade, 'total')),
                    'produtos_zerados' => array_sum(array_column($porUnidade, 'zerados')),
                    'atualizado_em' => now()->toIso8601String(),
                    'fonte' => 'produtos (MySQL)',
                ],
                'por_unidade' => array_values($porUnidade),
                'por_categoria' => array_values($porCategoria),
            ],
        ])->header('Cache-Control', 'private, no-store');
    }

    private static function serializarProduto(Produto $item, bool $comercial = true): array
    {
        $dados = [
            'id' => (string)$item->getKey(),
            'nome' => $item->nome,
            'categoria' => $item->categoria,
            'unidade' => $item->unidade,
            'estoque' => (string)$item->estoque,
            'codigo_barras' => $item->codigo_barras,
            'created_at' => $item->created_at?->toIso8601String(),
            'updated_at' => $item->updated_at?->toIso8601String(),
        ];
        if ($comercial) {
            $dados['custo'] = (string)$item->custo;
            $dados['preco'] = (string)$item->preco;
        }
        return $dados;
    }

    private function validarId(Request $request): int
    {
        $validado = Validator::make(['id' => $request->query('id')], [
            'id' => ['required', 'integer', 'min:1']
        ])->validate();
        return (int) $validado['id'];
    }
    private function erro(string $mensagem, int $codigo): JsonResponse
    {
        return response()->json([
            'status' => 'nok',
            'mensagem' => $mensagem,
            'data' => []
        ], $codigo);
    }
}