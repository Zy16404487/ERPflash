<template>
  <div class="data-table">
    <div class="table-header">
      <div class="header-left">
        <el-input v-model="searchKeyword" placeholder="搜索..." clearable style="width:220px" @clear="search" @keyup.enter="search" />
        <el-button @click="search" style="margin-left:8px">搜索</el-button>
      </div>
      <div class="header-right">
        <slot name="actions" />
        <el-button v-if="showAdd" type="primary" @click="$emit('add')">新增</el-button>
      </div>
    </div>
    <el-table :data="data" border stripe v-loading="loading" style="width:100%;margin-top:12px" @sort-change="handleSort">
      <slot />
      <el-table-column v-if="showActions" label="操作" width="180" fixed="right">
        <template #default="{ row }">
          <slot name="rowActions" :row="row" />
        </template>
      </el-table-column>
    </el-table>
    <div class="table-footer">
      <el-pagination v-model:current-page="currentPage" v-model:page-size="pageSize"
        :total="total" :page-sizes="[10,20,50,100]" layout="total,sizes,prev,pager,next" @change="fetchData" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";

const props = withDefaults(defineProps<{
  data: any[];
  total: number;
  loading?: boolean;
  showAdd?: boolean;
  showActions?: boolean;
  defaultSort?: string;
}>(), { showAdd: true, showActions: true, defaultSort: "created_at" });

const emit = defineEmits<{
  (e: "fetch", params: any): void;
  (e: "add"): void;
}>();

const currentPage = ref(1);
const pageSize = ref(20);
const searchKeyword = ref("");
const sortBy = ref(props.defaultSort);
const sortOrder = ref<"asc" | "desc">("desc");

function search() {
  currentPage.value = 1;
  fetchData();
}

function handleSort(sort: any) {
  if (sort.prop) {
    sortBy.value = sort.prop;
    sortOrder.value = sort.order === "ascending" ? "asc" : "desc";
    fetchData();
  }
}

function fetchData() {
  emit("fetch", {
    page: currentPage.value,
    pageSize: pageSize.value,
    sortBy: sortBy.value,
    sortOrder: sortOrder.value,
    keyword: searchKeyword.value,
  });
}

watch(() => props.total, () => {});
fetchData();

defineExpose({ fetchData });
</script>

<style scoped>
.table-header { display:flex; justify-content:space-between; align-items:center; }
.table-footer { margin-top:12px; display:flex; justify-content:flex-end; }
</style>
