<?php
namespace Bricks;

if ( ! defined( 'ABSPATH' ) ) exit; // Exit if accessed directly

class Woocommerce_Cart_V2_State_Empty extends Woo_Element {
	public $category        = 'woocommerce_cart';
	public $name            = 'woocommerce-cart-v2-state-empty';
	public $icon            = 'ti-layout';
	public $vue_component   = 'bricks-nestable';
	public $nestable        = true;
	public $panel_condition = [ 'templateType', '=', '__never__' ];

	public function get_label() {
		return esc_html__( 'Empty cart', 'bricks' ) . ' (' . esc_html__( 'State', 'bricks' ) . ')';
	}

	public function get_keywords() {
		return [ 'empty', 'cart', 'woocommerce', 'state', 'internal' ];
	}

	public function set_controls() {
		parent::set_controls();

		$this->controls['generatePredefinedElementsSeparator'] = [
			'type'  => 'separator',
			'label' => esc_html__( 'Insert a structure', 'bricks' ),
		];

		$this->controls['generatePredefinedElements'] = [
			'description' => $this->get_v2_generate_predefined_elements_description(),
			'type'        => 'select',
			'options'     => [
				'complete-empty-block' => esc_html__( 'Complete empty cart block', 'bricks' ),
			],
			'placeholder' => esc_html__( 'Choose structure', 'bricks' ) . '...',
		];

		$this->controls['generatePredefinedElementsApply'] = [
			'type'               => 'button',
			'label'              => esc_html__( 'Generate', 'bricks' ),
			'action'             => 'generatePredefinedElements',
			'generatorOperation' => 'generate',
			'generatorType'      => 'woocommerce',
			'generatorPage'      => 'cart',
			'generatorArea'      => 'state-empty',
			'sourceControl'      => 'generatePredefinedElements',
			'required'           => [ 'generatePredefinedElements', '!=', '' ],
		];
	}

	/**
	 * Render state children only.
	 *
	 * @since 2.4
	 */
	public function render() {
		echo Frontend::render_children( $this );
	}
}
